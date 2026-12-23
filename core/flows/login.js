import { need, has } from '../util.js';
import { Skip } from '../guard.js';

export async function login(ctx) {
  const { d, p, rec, settings } = ctx;
  const c = settings.credentials;
  await rec.step('uye-giris', 'form-acilis', async () => {
    await d.goto(need(p, 'login', 'paths'));
    await d.waitFor(need(p, 'loginEmail'));
    return { url: await d.currentUrl() };
  });
  await rec.step('uye-giris', 'hatali-sifre', async () => {
    if (!c?.email) throw new Skip('Test üyesi bilgisi girilmemiş');
    need(p, 'loginError');
    await d.goto(p.paths.login);
    await d.fill(p.s.loginEmail, c.email);
    await d.fill(p.s.loginPassword, 'yanlis-sifre-qa');
    await d.click(need(p, 'loginSubmit'));
    await d.waitFor(p.s.loginError, { timeout: 10000 });
    return { message: await d.text(p.s.loginError) };
  });
  await rec.step('uye-giris', 'basarili-giris', async () => {
    if (!c?.email || !c?.password) throw new Skip('Test üyesi bilgisi girilmemiş');
    await d.goto(p.paths.login);
    await d.fill(p.s.loginEmail, c.email);
    await d.fill(p.s.loginPassword, c.password);
    await d.click(need(p, 'loginSubmit'));
    await d.waitReady();
    if (has(p.s.loggedInMarker)) await d.waitFor(p.s.loggedInMarker, { timeout: 15000 });
    else if ((await d.currentUrl()).includes(p.paths.login)) throw new Error('Girişten sonra giriş sayfasında kalındı');
    ctx.loggedIn = true;
    return { redirectedTo: await d.currentUrl() };
  });
}

export async function logout(ctx) {
  const { d, p, rec } = ctx;
  if (!ctx.loggedIn) return;
  await rec.step('uye-giris', 'cikis', async () => {
    await d.click(need(p, 'logout'));
    await d.waitReady();
    if (has(p.s.loggedInMarker) && (await d.isVisible(p.s.loggedInMarker))) throw new Error('Çıkıştan sonra oturum hâlâ açık görünüyor');
    ctx.loggedIn = false;
  });
}
