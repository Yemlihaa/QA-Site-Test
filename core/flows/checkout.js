import { need, has, totals } from '../util.js';
import { SafetyStop, Skip } from '../guard.js';

const orderTotals = (d, p) => (p.orderTotals === false ? {} : totals(d, p));

export async function checkout(ctx, { guest }) {
  const { d, p, rec, settings } = ctx;
  const flow = guest ? 'siparis-misafir' : 'siparis-uye';
  await rec.step(flow, 'baslat', async () => {
    await d.goto(need(p, 'cart', 'paths'));
    await d.click(need(p, 'checkoutStart'));
    await d.waitReady();
    if (guest && has(p.s.guestCheckout)) { await d.click(p.s.guestCheckout); await d.waitReady(); }
    return { url: await d.currentUrl() };
  });
  let missing = [];
  let addressDone = false;
  const needAddress = () => { if (!addressDone) throw new Skip('Adres adımı geçilemedi'); };
  if (guest) {
    await rec.step(flow, 'misafir-form', async () => {
      const filled = [], skipped = [], absent = [];
      for (const [k, s] of Object.entries(p.s.guestFields || {})) {
        const v = settings.guestData?.[k];
        if (!has(s)) continue;
        if (v == null || v === '') { skipped.push(k); continue; }
        if (filled.length && !(await d.waitUntil(() => d.count(s), 3000))) { absent.push(k); continue; }
        await d.fill(s, v, { optionSpec: p.s.selectOption });
        filled.push(k);
      }
      missing = skipped;
      return { filled, skipped, absent };
    });
  }
  await rec.step(flow, 'adres', async () => {
    const save = p.s.addressSaveButton;
    if (has(save) && (await d.isVisible(save))) { await d.click(save); await d.waitReady(); }
    else await d.click(need(p, 'addressNext'));
    await d.waitReady();
    const errors = has(p.s.formError) ? await d.count(p.s.formError) : null;
    if (errors && missing.length) throw new Skip(`Adres formu geçilemedi: test verisi eksik (${missing.join(', ')})`);
    if (errors) throw new Error(`Adres formunda ${errors} alan hatası kaldı`);
    if (has(save) && has(p.s.addressNext) && (await d.isVisible(p.s.addressNext))) { await d.click(p.s.addressNext); await d.waitReady(); }
    if (has(save) && has(p.s.addressNext) && (await d.isVisible(save))) throw new Error('Adres kaydedilemedi: "Adresi Kaydet" butonu hâlâ görünüyor');
    addressDone = true;
    return { errors, ...(await orderTotals(d, p)) };
  });
  await rec.step(flow, 'kargo', async () => {
    needAddress();
    if (has(p.s.shippingEmpty) && (await d.waitUntil(() => d.isVisible(p.s.shippingEmpty), 10000))) {
      addressDone = false;
      throw new Error(`Kargo seçeneği yok. Site mesajı: ${(await d.text(p.s.shippingEmpty)).slice(0, 140)}`);
    }
    const n = await d.waitUntil(() => d.count(need(p, 'shippingOption')), 10000);
    if (!n) throw new Error('Kargo seçeneği listelenmedi');
    if (await d.isVisible(p.s.shippingOption)) await d.click(p.s.shippingOption);
    else await d.q('check', p.s.shippingOption, true);
    await d.sleep(1000);
    if (has(p.s.shippingNext)) { await d.click(p.s.shippingNext); await d.waitReady(); }
    return { shippingOptions: n, ...(await orderTotals(d, p)) };
  });
  await rec.step(flow, 'odeme-secenekleri', async () => {
    needAddress();
    const n = await d.waitUntil(() => d.count(need(p, 'paymentMethod')), 10000);
    if (!n) throw new Error('Ödeme yöntemi listelenmedi');
    const methods = (await d.texts(p.s.paymentMethod)).filter(Boolean);
    return { methodCount: n, methods, hasInstallments: has(p.s.installments) ? (await d.count(p.s.installments)) > 0 : null, ...(await orderTotals(d, p)) };
  });
  await rec.step(flow, 'sozlesme', async () => {
    needAddress();
    const s = need(p, 'agreement');
    const n = await d.count(s);
    if (!n) throw new Error('Sözleşme onay kutusu bulunamadı');
    for (let i = 0; i < n; i++) await d.q('check', { ...(typeof s === 'string' ? { css: s } : s), index: i }, true);
    return { agreements: n };
  });
  await rec.step(flow, 'onay-oncesi-dur', async () => {
    needAddress();
    const visible = await d.isVisible(need(p, 'orderConfirm'));
    if (settings.environment !== 'test') throw new SafetyStop(`Canlı ortam: sipariş onayından önce durdu (onay butonu görünür: ${visible})`);
    return { confirmVisible: visible, note: 'Uçtan uca onay bu sürümde kapalı' };
  });
}
