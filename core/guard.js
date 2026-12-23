export class SafetyStop extends Error {
  constructor(msg) { super(msg); this.name = 'SafetyStop'; }
}

export class Skip extends Error {
  constructor(msg) { super(msg); this.name = 'Skip'; }
}

const ORDER_POST = /siparis.*(tamamla|onay)|order.*(complete|confirm|create|finish)|payment.*(pay|submit|complete)|odeme.*(yap|gonder|tamamla)|checkout.*(complete|submit)/i;

export function shouldBlock(method, url, mode) {
  if (method !== 'POST' || !mode) return false;
  if (mode === 'all') return true;
  return ORDER_POST.test(url);
}
