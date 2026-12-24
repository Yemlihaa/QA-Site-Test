import { chromium } from 'playwright';
import { Driver } from '../core/driver.js';
import { shouldBlock } from '../core/guard.js';

export class PlaywrightDriver extends Driver {
  constructor({ headed = false } = {}) { super(); this.headed = headed; }

  async start() { this.browser = await chromium.launch({ headless: !this.headed }); }
  async stop() { await this.ctx?.close().catch(() => {}); await this.browser?.close(); }

  async resetSession(vp) {
    await this.ctx?.close().catch(() => {});
    this.ctx = await this.browser.newContext({
      viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.mobile, hasTouch: !!vp.mobile,
      deviceScaleFactor: vp.mobile ? 2 : 1, locale: 'tr-TR', ...(vp.userAgent ? { userAgent: vp.userAgent } : {}),
    });
    this.page = await this.ctx.newPage();
    this.page.on('console', (m) => { if (m.type() === 'error') this.emit('console', m.text()); });
    this.page.on('pageerror', (e) => this.emit('console', `pageerror: ${e.message}`));
    this.page.on('requestfailed', (r) => { const t = r.failure()?.errorText || ''; if (!/ERR_ABORTED|BLOCKED_BY_CLIENT/.test(t)) this.emit('network', `${r.method()} ${r.url()} ${t}`); });
    this.page.on('response', (r) => { if (r.status() >= 400) this.emit('network', `${r.status()} ${r.url()}`); });
    await this.page.route('**/*', (route) => {
      const q = route.request();
      return shouldBlock(q.method(), q.url(), this.blockMode) ? route.abort('blockedbyclient') : route.continue();
    });
  }

  _eval(expr) { return this.page.evaluate(expr); }
  async _navigate(url) { await this.page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 }); }
  _mouseClick(x, y) { return this.page.mouse.click(x, y); }
  _insertText(t) { return this.page.keyboard.insertText(t); }
  async _screenshot() { const b = await this.page.screenshot({ type: 'jpeg', quality: 55 }); return `data:image/jpeg;base64,${b.toString('base64')}`; }
}
