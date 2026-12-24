import { DATA_NAMES } from './labels.js';

const key = (r) => `${r.viewport}|${r.leg || ''}|${r.flow}|${r.name}`;
const NUM = ['cartSubtotal', 'cartDiscount', 'cartTotal', 'orderTotal', 'discount'];
const CNT = ['items', 'shippingOptions', 'agreements', 'errors'];

export function compare(oldSteps, newSteps) {
  const map = new Map(oldSteps.map((r) => [key(r), r]));
  const rows = [];
  for (const n of newSteps) { const o = map.get(key(n)); map.delete(key(n)); rows.push(row(o, n)); }
  for (const o of map.values()) rows.push(row(o, null));
  return rows;
}

function row(o, n) {
  const issues = [];
  const b = n || o;
  if (n?.status === 'fail') issues.push(o?.status === 'ok' ? 'Eski sitede çalışan adım yeni sitede başarısız' : 'Adım başarısız');
  if (o && !n) issues.push('Adım yeni sitede çalışmadı');
  if (n?.consoleErrors?.length) issues.push(`Konsol hatası: ${n.consoleErrors.length}`);
  if (n?.networkErrors?.length) issues.push(`Ağ hatası: ${n.networkErrors.length}`);
  if (o && n) {
    for (const k of NUM) { const a = o.data?.[k], c = n.data?.[k]; if (a != null && c != null && Math.abs(a - c) > 0.01) issues.push(`${DATA_NAMES[k] || k}: ${a} → ${c}`); }
    for (const k of CNT) { const a = o.data?.[k], c = n.data?.[k]; if (a != null && c != null && a !== c) issues.push(`${DATA_NAMES[k] || k}: ${a} → ${c}`); }
    const am = o.data?.methods, bm = n.data?.methods;
    if (am && bm) { const miss = am.filter((m) => !bm.includes(m)); if (miss.length) issues.push(`Yeni sitede olmayan ödeme yöntemi: ${miss.join(', ')}`); }
  }
  return { viewport: b.viewport, leg: b.leg || null, flow: b.flow, name: b.name, old: o || null, new: n || null, issues };
}

export function summarize(rows) {
  const s = { total: rows.length, ok: 0, fail: 0, stopped: 0, skipped: 0, issues: 0 };
  for (const r of rows) { const x = r.new || r.old; s[x.status] = (s[x.status] || 0) + 1; if (r.issues.length) s.issues++; }
  return s;
}
