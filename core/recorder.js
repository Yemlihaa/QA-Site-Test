import { Skip } from './guard.js';

export class Recorder {
  constructor(driver, meta, onStep, onStart) {
    this.d = driver;
    this.meta = meta;
    this.onStep = onStep;
    this.onStart = onStart;
    this.steps = [];
  }

  async step(flow, name, fn) {
    if (this.d.cancelled) throw new Error('Test kullanıcı tarafından durduruldu');
    this.onStart?.({ flow, name });
    const cons = [], net = [];
    const fc = (m) => { if (!/ERR_BLOCKED_BY_CLIENT/.test(m)) cons.push(m); }, fn2 = (m) => net.push(m);
    this.d.on('console', fc);
    this.d.on('network', fn2);
    const rec = { ...this.meta, flow, name, status: 'ok', data: {}, error: null };
    const t0 = Date.now();
    try {
      const data = await fn();
      if (data && typeof data === 'object') rec.data = data;
    } catch (e) {
      if (this.d.cancelled) throw e;
      rec.status = e instanceof Skip || e?.name === 'Skip' ? 'skipped' : e?.name === 'SafetyStop' ? 'stopped' : 'fail';
      rec.error = String(e?.message || e).split('\n')[0].slice(0, 300);
    }
    rec.ms = Date.now() - t0;
    this.d.off('console', fc);
    this.d.off('network', fn2);
    rec.consoleErrors = cons.slice(0, 20);
    rec.networkErrors = net.slice(0, 20);
    if (rec.status !== 'skipped') rec.screenshot = await this.d.screenshot();
    this.steps.push(rec);
    this.onStep?.(rec);
    return rec;
  }
}
