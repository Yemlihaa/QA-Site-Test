import { need, has, totals } from '../util.js';
import { Skip } from '../guard.js';

const num = (s) => Number(String(s || '').replace(/\D/g, '')) || 0;

async function addProduct(ctx, key) {
  const { d, p, settings } = ctx;
  const path = settings.products?.[key];
  if (!path) throw new Skip(`Bu türde test ürünü yok: ${key}`);
  await d.goto(path);
  const add = need(p, 'addToCart');
  if (has(p.s.variantOption) && (await d.count(p.s.variantOption))) {
    const base = typeof p.s.variantOption === 'string' ? { css: p.s.variantOption } : p.s.variantOption;
    const n = await d.count(base);
    for (let i = 0; i < n; i++) {
      const one = { ...base, index: i };
      const opts = await d.q('optionCount', one);
      if (opts) {
        const cur = await d.value(one);
        if (cur && cur !== '0') continue;
        for (let k = 1; k < opts; k++) {
          await d.q('selectIndex', one, k);
          await d.sleep(800);
          if (await d.isVisible(add)) break;
        }
      }
    }
    if (!(await d.isVisible(add))) {
      for (let i = 0; i < n && !(await d.isVisible(add)); i++) {
        if (await d.q('optionCount', { ...base, index: i })) continue;
        await d.click({ ...base, index: i }).catch(() => {});
        await d.sleep(800);
      }
    }
  }
  const before = num(await d.text(need(p, 'cartCount')));
  const added = () => d.waitUntil(async () => { const v = num(await d.text(p.s.cartCount)); return v > before ? v : null; }, 10000);
  await d.click(add);
  let after = await added();
  const retried = !after;
  if (!after) { await d.click(add); after = await added(); }
  if (!after) throw new Error(`Sepet sayacı artmadı (${before} → ${num(await d.text(p.s.cartCount))})`);
  return { product: path, cartCountBefore: before, cartCountAfter: after, ...(retried ? { note: 'İlk tıklama sepete eklemedi, ikinci tıklamada eklendi' } : {}) };
}

export async function cart(ctx) {
  const { d, p, rec } = ctx;
  for (const key of ['simple', 'variant', 'campaign']) await rec.step('sepet', `ekle-${key}`, () => addProduct(ctx, key));
  await rec.step('sepet', 'sepet-sayfasi', async () => {
    await d.goto(need(p, 'cart', 'paths'));
    await d.waitFor(need(p, 'cartItem'), { timeout: 10000, visible: false }).catch(() => {});
    return { items: await d.count(p.s.cartItem), ...(await totals(d, p)) };
  });
  const change = async (key) => {
    const t0 = (await totals(d, p)).cartTotal;
    await d.click(need(p, key));
    await d.waitUntil(async () => (await totals(d, p)).cartTotal !== t0, 8000);
    return totals(d, p);
  };
  await rec.step('sepet', 'adet-artir', () => change('qtyIncrease'));
  await rec.step('sepet', 'adet-azalt', () => change('qtyDecrease'));
}

async function openCoupon(d, p) {
  const input = need(p, 'couponInput');
  const t = p.s.couponToggle;
  await d.waitUntil(async () => (await d.isVisible(input)) || (has(t) && (await d.isVisible(t))), 15000);
  if (!(await d.isVisible(input)) && has(t)) { await d.click(t); await d.sleep(800); }
  await d.waitFor(input, { timeout: 5000 });
}

export async function coupon(ctx) {
  const { d, p, rec, settings } = ctx;
  const where = p.paths.checkout || p.paths.cart;
  await rec.step('kupon', 'kampanya-yansimasi', async () => {
    await d.goto(need(p, 'cart', 'paths'));
    const t = await totals(d, p);
    const discount = t.cartSubtotal != null && t.cartTotal != null ? Math.round((t.cartSubtotal - t.cartTotal) * 100) / 100 : null;
    return { ...t, discount };
  });
  await rec.step('kupon', 'gecersiz-kupon', async () => {
    need(p, 'couponMessage');
    await d.goto(where);
    await openCoupon(d, p);
    await d.fill(p.s.couponInput, 'QA-GECERSIZ-KUPON');
    await d.click(need(p, 'couponApply'));
    await d.sleep(2000);
    return { message: await d.text(p.s.couponMessage) };
  });
  await rec.step('kupon', 'gecerli-kupon', async () => {
    if (!settings.couponCode) throw new Skip('Test kupon kodu girilmemiş');
    await d.goto(where);
    await openCoupon(d, p);
    await d.fill(p.s.couponInput, settings.couponCode);
    await d.click(need(p, 'couponApply'));
    await d.sleep(2500);
    return { message: has(p.s.couponMessage) ? await d.text(p.s.couponMessage) : null, ...(await totals(d, p)) };
  });
}

export async function clearCart(ctx) {
  const { d, p, rec } = ctx;
  await rec.step('sepet', 'temizle', async () => {
    await d.goto(need(p, 'cart', 'paths'));
    const items = need(p, 'cartItem');
    await d.waitFor(items, { timeout: 5000, visible: false }).catch(() => {});
    for (let i = 0; i < 30 && (await d.count(items)); i++) {
      const n = await d.count(items);
      if (await d.isVisible(need(p, 'cartRemove'))) await d.click(p.s.cartRemove);
      else if (has(p.s.qtyDecrease) && (await d.isVisible(p.s.qtyDecrease))) await d.click(p.s.qtyDecrease);
      else break;
      if (has(p.s.cartRemoveConfirm)) {
        await d.sleep(600);
        if (await d.isVisible(p.s.cartRemoveConfirm)) await d.click(p.s.cartRemoveConfirm);
      }
      await d.waitUntil(async () => (await d.count(items)) < n, 3000);
      await d.sleep(400);
    }
    const remaining = await d.count(items);
    if (remaining) throw new Error(`Sepette ${remaining} ürün kaldı${(await d.isVisible(p.s.cartRemove)) ? '' : ' (görünür silme butonu yok)'}`);
    return { remaining };
  });
}
