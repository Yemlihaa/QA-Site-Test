import { DOM_HELPER } from './dom.js';
import { SafetyStop } from './guard.js';

const HELPER_SRC = `(${DOM_HELPER.toString()})`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const transient = (e) => /context was destroyed|Cannot find context|navigat|Inspected target navigated|Execution context/i.test(String(e?.message || e));

export class Driver {
  constructor() {
    this.baseUrl = null;
    this.live = true;
    this.confirmSpec = null;
    this.blockMode = null;
    this.onCovered = null;
    this.listeners = { console: [], network: [] };
  }

  emit(kind, msg) { for (const f of this.listeners[kind]) f(msg); }
  on(kind, f) { this.listeners[kind].push(f); }
  off(kind, f) { this.listeners[kind] = this.listeners[kind].filter((x) => x !== f); }

  async q(op, s, x) {
    const expr = `${HELPER_SRC}(${JSON.stringify({ op, s, x })})`;
    for (let i = 0; ; i++) {
      try { return await this._eval(expr); } catch (e) {
        if (i < 6 && transient(e)) { await sleep(500); continue; }
        throw e;
      }
    }
  }

  url(path) { return new URL(path, this.baseUrl).toString(); }
  sleep(ms) { return sleep(ms); }

  async goto(path) {
    await this._navigate(this.url(path));
    await this.waitReady();
  }

  async waitReady(timeout = 30000) {
    const end = Date.now() + timeout;
    await sleep(300);
    while (Date.now() < end) {
      try { if ((await this._eval('document.readyState')) !== 'loading') break; } catch {}
      await sleep(250);
    }
    await sleep(700);
  }

  async waitUntil(fn, timeout = 10000, every = 250) {
    const end = Date.now() + timeout;
    let last;
    while (Date.now() < end) {
      if (this.cancelled) throw new Error('Test kullanıcı tarafından durduruldu');
      try { last = await fn(); if (last) return last; } catch {}
      await sleep(every);
    }
    return last;
  }

  async waitFor(s, { timeout = 15000, visible = true } = {}) {
    const ok = await this.waitUntil(() => this.q(visible ? 'anyVisible' : 'count', s), timeout);
    if (!ok) throw new Error(`Öğe bulunamadı: ${JSON.stringify(s)}`);
  }

  count(s) { return this.q('count', s); }
  isVisible(s) { return this.q('anyVisible', s); }
  text(s) { return this.q('text', s); }
  texts(s) { return this.q('texts', s); }
  value(s) { return this.q('value', s); }
  currentUrl() { return this.q('url'); }

  async click(s, { timeout = 15000 } = {}) {
    await this.waitFor(s, { timeout });
    if (this.live && this.confirmSpec && (await this.q('isConfirm', s, this.confirmSpec))) {
      throw new SafetyStop('Canlı ortamda sipariş onay butonuna tıklama engellendi');
    }
    for (let attempt = 0; attempt < 3; attempt++) {
      const p = await this.q('point', s);
      if (p.error) throw new Error(`Öğe bulunamadı: ${JSON.stringify(s)}`);
      await sleep(150);
      const p2 = await this.q('point', s);
      if (!p2.inView) { await sleep(400); if (attempt < 2) continue; throw new Error('Öğe ekranın görünür alanına getirilemedi'); }
      if (p2.covered) {
        if (this.onCovered && (await this.onCovered(p2.covered))) { await sleep(600); continue; }
        throw new Error(`Tıklanacak öğenin üstünü başka bir öğe kapatıyor: ${p2.covered}`);
      }
      await this._mouseClick(p2.x, p2.y);
      await sleep(300);
      return;
    }
    throw new Error('Tıklama tamamlanamadı');
  }

  async fill(s, value, { optionSpec } = {}) {
    await this.waitFor(s, { visible: false });
    await this.waitUntil(async () => !(await this.q('info', s))?.disabled, 10000);
    const info = await this.q('info', s);
    if (info.tag === 'SELECT') {
      if (!(await this.waitUntil(() => this.q('select', s, value), 10000))) throw new Error(`Seçenek bulunamadı: ${value}`);
      await sleep(600);
      return;
    }
    if (info.type === 'checkbox' || info.type === 'radio') {
      await this.q('check', s, !!value);
      return;
    }
    if ((info.readonly || info.dropdown) && optionSpec) {
      const any = { ...(typeof optionSpec === 'string' ? { css: optionSpec } : optionSpec), visible: true };
      let open = false;
      for (let attempt = 0; attempt < 3 && !open; attempt++) {
        await sleep(attempt * 1000);
        await this.click(s);
        open = await this.waitUntil(() => this.isVisible(any), 4000);
        if (!open) await this.q('blur', s);
      }
      if (!open && info.readonly) throw new Error(`Seçim listesi açılmadı: ${value}`);
      if (open) {
      await this._insertText(String(value).slice(0, 5));
      const exact = { ...any, text: String(value) };
      const found = await this.waitFor(exact, { timeout: 4000 }).then(() => true, () => false);
      if (!found) await this.q('focusClear', s);
      await this.click(found ? exact : any);
      await sleep(600);
      return;
      }
    }
    await this.q('focusClear', s);
    await this._insertText(String(value));
    await this.q('change');
  }

  async screenshot() {
    try { return await this._screenshot(); } catch { return null; }
  }
}
