import { Skip } from './guard.js';

export const has = (v) => v != null && v !== '' && !(typeof v === 'object' && !v.css && !Object.keys(v).length);

export function need(profile, key, group = 's') {
  const v = profile[group]?.[key];
  if (!has(v)) throw new Skip(`Profilde tanımlı değil: ${key}`);
  return v;
}

export function money(s) {
  if (!s) return null;
  const m = String(s).replace(/\s/g, '').match(/\d[\d.,]*/);
  if (!m) return null;
  const n = Number(m[0].replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

export async function totals(d, p) {
  const out = {};
  for (const k of ['cartSubtotal', 'cartDiscount', 'cartTotal', 'orderTotal']) {
    if (has(p.s[k]) && (await d.count(p.s[k]))) out[k] = money(await d.text(p.s[k]));
  }
  return out;
}
