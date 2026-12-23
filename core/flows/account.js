import { need, has } from '../util.js';
import { Skip, SafetyStop } from '../guard.js';

const errCount = async (d, p) => (has(p.s.formError) ? d.count(p.s.formError) : null);

export async function register(ctx) {
  const { d, p, rec, settings } = ctx;
  const f = p.s.registerFields || {};
  const live = settings.environment !== 'test';
  const open = async () => { await d.goto(need(p, 'register', 'paths')); await d.waitFor(need(p, 'registerSubmit')); };
  const fill = async (data) => {
    for (const [k, s] of Object.entries(f)) if (has(s) && data[k] != null && (await d.count(s))) await d.fill(s, data[k]);
  };
  const email = () => { const [u, dom] = (settings.registerData.email || 'qa-test@example.com').split('@'); return `${u}+${Date.now()}@${dom}`; };
  if (live) d.blockMode = 'all';
  try {
    await rec.step('kayit', 'form-acilis', async () => {
      await open();
      const fields = {};
      for (const [k, s] of Object.entries(f)) if (has(s)) fields[k] = (await d.count(s)) > 0;
      return { fields };
    });
    await rec.step('kayit', 'bos-gonderim', async () => {
      await open();
      await d.click(p.s.registerSubmit);
      await d.sleep(1200);
      return { errors: await errCount(d, p) };
    });
    await rec.step('kayit', 'gecersiz-eposta', async () => {
      await open();
      await fill({ ...settings.registerData, email: 'gecersiz-eposta' });
      await d.click(p.s.registerSubmit);
      await d.sleep(1200);
      return { errors: await errCount(d, p), stayedOnForm: (await d.currentUrl()).includes(p.paths.register) };
    });
    await rec.step('kayit', 'sifre-uyusmazligi', async () => {
      if (!has(f.passwordRepeat)) throw new Skip('Sitede şifre tekrar alanı yok');
      await open();
      await fill({ ...settings.registerData, email: email(), passwordRepeat: 'Uyusmayan-Qa-1' });
      await d.click(p.s.registerSubmit);
      await d.sleep(1200);
      return { errors: await errCount(d, p) };
    });
    await rec.step('kayit', 'yeni-kayit', async () => {
      await open();
      await fill({ ...settings.registerData, email: email() });
      if (live) throw new SafetyStop('Canlı ortam: form dolduruldu, gönderilmedi');
      d.blockMode = null;
      await d.click(p.s.registerSubmit);
      await d.waitReady();
      return { redirectedTo: await d.currentUrl(), message: has(p.s.registerMessage) ? await d.text(p.s.registerMessage) : null };
    });
  } finally {
    d.blockMode = live ? 'order' : null;
  }
}

const SOCIAL = ['google', 'facebook', 'apple'];

export async function loginMethods(ctx) {
  const { d, p, rec } = ctx;
  const m = p.s.loginMethods || {};
  await rec.step('giris-yontemleri', 'liste', async () => {
    await d.goto(need(p, 'login', 'paths'));
    const found = {};
    for (const [k, s] of Object.entries(m)) if (has(s)) found[k] = (await d.count(s)) > 0;
    return { methods: Object.keys(found).filter((k) => found[k]), missing: Object.keys(found).filter((k) => !found[k]) };
  });
  for (const k of SOCIAL) {
    if (!has(m[k])) continue;
    await rec.step('giris-yontemleri', `yonlendirme-${k}`, async () => {
      await d.goto(p.paths.login);
      const host = new URL(d.baseUrl).host;
      if (!(await d.count(m[k]))) throw new Skip('Bu sitede bu giriş yöntemi yok');
      if (await d.count(`${m[k]}[data-toggle^=signin-]`)) throw new Skip('Açılır pencereyle giriş yapılıyor; elle kontrol edin');
      await d.click(m[k]);
      const target = await d.waitUntil(async () => { const u = await d.currentUrl(); return new URL(u).host !== host ? u : null; }, 8000);
      if (!target) {
        const msg = (await d.text('body'))?.replace(/\s+/g, ' ').slice(0, 160);
        throw new Error(/error|hata/i.test(msg || '') ? `Sağlayıcıya yönlendirme olmadı. Sayfa mesajı: ${msg}` : 'Sağlayıcıya yönlendirme olmadı');
      }
      return { provider: new URL(target).host };
    });
  }
  if (has(m.telefon)) {
    await rec.step('giris-yontemleri', 'telefon-formu', async () => {
      await d.goto(p.paths.login);
      await d.click(m.telefon);
      await d.sleep(800);
      return { phoneInputVisible: has(p.s.phoneInput) ? await d.isVisible(p.s.phoneInput) : null };
    });
  }
}

export async function accountEdit(ctx) {
  const { d, p, rec, settings } = ctx;
  if (!ctx.loggedIn) return;
  await rec.step('hesap', 'hesap-sayfalari', async () => {
    const pages = p.s.accountPages || {};
    if (!Object.values(pages).some(has)) throw new Skip('Profilde hesap sayfaları tanımlı değil');
    const out = {};
    for (const [k, path] of Object.entries(pages)) if (has(path)) { await d.goto(path); out[k] = await d.currentUrl(); }
    return { pages: out };
  });
  const pf = p.s.profileFields || {};
  let original = null;
  await rec.step('hesap', 'profil-guncelle', async () => {
    if (!has(pf.name)) throw new Skip('Profilde ad alanı tanımlı değil');
    await d.goto(need(p, 'profile', 'paths'));
    original = await d.value(pf.name);
    await d.fill(pf.name, `${original} QA`);
    await d.click(need(p, 'profileSave'));
    await d.waitReady();
    await d.goto(p.paths.profile);
    const saved = await d.value(pf.name);
    if (saved !== `${original} QA`) throw new Error(`Kaydedilen değer okunamadı: ${saved}`);
    return { saved: true };
  });
  await rec.step('hesap', 'profil-geri-al', async () => {
    if (original == null) throw new Skip('Geri alınacak değer yok');
    await d.goto(p.paths.profile);
    await d.fill(pf.name, original);
    await d.click(p.s.profileSave);
    await d.waitReady();
    await d.goto(p.paths.profile);
    if ((await d.value(pf.name)) !== original) throw new Error('Profil eski hâline dönmedi');
    return { restored: true };
  });
  await rec.step('hesap', 'sifre-formu', async () => {
    await d.goto(need(p, 'password', 'paths'));
    await d.click(need(p, 'passwordSave'));
    await d.sleep(1200);
    return { emptySubmitErrors: await errCount(d, p), note: 'Şifre değiştirilmez' };
  });
  let before = 0;
  await rec.step('hesap', 'adres-ekle', async () => {
    await d.goto(need(p, 'address', 'paths'));
    before = await d.count(need(p, 'addressItem'));
    await d.click(need(p, 'addressAdd'));
    await d.sleep(800);
    const data = { ...settings.guestData, title: 'QA Test Adresi' };
    for (const [k, s] of Object.entries(p.s.addressFields || {})) if (has(s) && data[k] != null) await d.fill(s, data[k], { optionSpec: p.s.selectOption });
    await d.click(need(p, 'addressSave'));
    await d.waitReady();
    await d.goto(p.paths.address);
    const after = await d.count(p.s.addressItem);
    if (after !== before + 1) throw new Error(`Adres sayısı ${before} → ${after}`);
    return { before, after };
  });
  await rec.step('hesap', 'adres-sil', async () => {
    const item = { ...(typeof p.s.addressItem === 'string' ? { css: p.s.addressItem } : p.s.addressItem), text: 'QA Test Adresi' };
    if (!(await d.count(item))) throw new Skip('Silinecek test adresi yok');
    const rm = typeof p.s.addressRemove === 'string' ? { css: p.s.addressRemove } : p.s.addressRemove;
    await d.click({ ...rm, within: item, visible: true });
    await d.sleep(1500);
    await d.goto(p.paths.address);
    return { after: await d.count(p.s.addressItem) };
  });
}
