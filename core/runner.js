import { Recorder } from './recorder.js';
import { has } from './util.js';
import { login, logout } from './flows/login.js';
import { register, loginMethods, accountEdit } from './flows/account.js';
import { cart, coupon, clearCart } from './flows/cart.js';
import { checkout } from './flows/checkout.js';

export const FLOWS = {
  kayit: 'Üye kayıt',
  'giris-yontemleri': 'Giriş yöntemleri',
  hesap: 'Hesap düzenleme',
  uye: 'Üye alışverişi',
  misafir: 'Misafir alışverişi',
};

export const VIEWPORTS = {
  desktop: { width: 1440, height: 900, mobile: false },
  mobile: { width: 390, height: 844, mobile: true },
};

export async function runSite({ d, profile, settings, site, flows, viewport, onStep, onProgress }) {
  const live = settings.environment !== 'test';
  d.baseUrl = site.baseUrl;
  d.live = live;
  d.confirmSpec = has(profile.s.orderConfirm) ? profile.s.orderConfirm : null;
  d.onCovered = async (desc) => {
    const banner = profile.s.cookieBanner, reject = profile.s.cookieReject;
    if (!has(banner) || !has(reject) || !(await d.isVisible(reject))) return false;
    const saved = d.onCovered;
    d.onCovered = null;
    try { await d.click(reject); } finally { d.onCovered = saved; }
    return true;
  };
  const steps = [];
  for (const flow of flows) {
    onProgress?.(`${site.label} · ${viewport} · ${FLOWS[flow] || flow}`);
    await d.resetSession(VIEWPORTS[viewport]);
    d.blockMode = live ? 'order' : null;
    const rec = new Recorder(d, { site: site.key, viewport }, onStep);
    const ctx = { d, p: profile, settings, rec, loggedIn: false };
    if (flow === 'kayit') await register(ctx);
    else if (flow === 'giris-yontemleri') await loginMethods(ctx);
    else if (flow === 'hesap') { await login(ctx); await accountEdit(ctx); await logout(ctx); }
    else if (flow === 'uye' || flow === 'misafir') {
      if (flow === 'uye') { await login(ctx); if (!ctx.loggedIn) { steps.push(...rec.steps); continue; } }
      await cart(ctx);
      await coupon(ctx);
      await checkout(ctx, { guest: flow === 'misafir' });
      await clearCart(ctx);
      await logout(ctx);
    }
    steps.push(...rec.steps);
  }
  return steps;
}
