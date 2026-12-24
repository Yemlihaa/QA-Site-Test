import { BrowserWindow } from 'electron';
import { Driver } from '../core/driver.js';
import { shouldBlock } from '../core/guard.js';

let seq = 0;

export class ElectronDriver extends Driver {
  constructor({ show = false } = {}) {
    super();
    this.show = show;
    this.cancelled = false;
    this.urls = new Map();
    this.waiters = [];
    this.win = null;
  }

  check() { if (this.cancelled) throw new Error('Test kullanıcı tarafından durduruldu'); }
  send(method, params = {}) { return this.win.webContents.debugger.sendCommand(method, params); }

  async resetSession(vp) {
    this.check();
    await this.close();
    this.win = new BrowserWindow({
      width: vp.width, height: vp.height + 40, show: this.show, title: 'Test penceresi',
      paintWhenInitiallyHidden: true,
      webPreferences: { offscreen: !this.show, partition: `qa-${Date.now()}-${seq++}`, backgroundThrottling: false, contextIsolation: true, sandbox: true, nodeIntegration: false },
    });
    this.win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    await this.win.loadURL('about:blank');
    const dbg = this.win.webContents.debugger;
    dbg.attach('1.3');
    dbg.on('message', (_e, method, params) => this.onEvent(method, params));
    for (const m of ['Page.enable', 'Runtime.enable', 'Network.enable']) await this.send(m);
    await this.send('Fetch.enable', { patterns: [{ urlPattern: '*', requestStage: 'Request' }] });
    await this.send('Emulation.setDeviceMetricsOverride', { width: vp.width, height: vp.height, deviceScaleFactor: vp.mobile ? 2 : 1, mobile: !!vp.mobile });
    await this.send('Emulation.setTouchEmulationEnabled', { enabled: !!vp.mobile, maxTouchPoints: vp.mobile ? 5 : 1 });
    if (vp.userAgent) await this.send('Emulation.setUserAgentOverride', { userAgent: vp.userAgent, platform: 'Android', acceptLanguage: 'tr-TR,tr' });
  }

  async close() {
    if (this.win && !this.win.isDestroyed()) {
      try { this.win.webContents.debugger.detach(); } catch {}
      this.win.destroy();
    }
    this.win = null;
  }

  onEvent(method, p) {
    if (method === 'Fetch.requestPaused') {
      const block = shouldBlock(p.request.method, p.request.url, this.blockMode);
      (block ? this.send('Fetch.failRequest', { requestId: p.requestId, errorReason: 'BlockedByClient' }) : this.send('Fetch.continueRequest', { requestId: p.requestId })).catch(() => {});
    } else if (method === 'Network.requestWillBeSent') {
      this.urls.set(p.requestId, `${p.request.method} ${p.request.url}`);
      if (this.urls.size > 2000) this.urls.clear();
    } else if (method === 'Network.responseReceived') {
      if (p.response.status >= 400) this.emit('network', `${p.response.status} ${p.response.url}`);
    } else if (method === 'Network.loadingFailed') {
      if (!p.canceled && !/ERR_ABORTED|BLOCKED_BY_CLIENT/.test(p.errorText || '') && p.blockedReason == null) this.emit('network', `${this.urls.get(p.requestId) || ''} ${p.errorText}`);
    } else if (method === 'Runtime.exceptionThrown') {
      this.emit('console', `pageerror: ${p.exceptionDetails?.exception?.description?.split('\n')[0] || p.exceptionDetails?.text}`);
    } else if (method === 'Runtime.consoleAPICalled' && p.type === 'error') {
      this.emit('console', p.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 300));
    } else if (method === 'Page.domContentEventFired') {
      const w = this.waiters; this.waiters = []; w.forEach((f) => f());
    }
  }

  async q(op, s, x) { this.check(); return super.q(op, s, x); }

  async _eval(expression) {
    const r = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  }

  async _navigate(url) {
    this.check();
    const loaded = new Promise((res) => { this.waiters.push(res); setTimeout(res, 45000); });
    const r = await this.send('Page.navigate', { url });
    if (r.errorText) throw new Error(`Sayfa açılamadı: ${r.errorText}`);
    await loaded;
  }

  async _mouseClick(x, y) {
    await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await this.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await this.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  }

  _insertText(text) { return this.send('Input.insertText', { text }); }

  async _screenshot() {
    let timer;
    const r = await Promise.race([
      this.send('Page.captureScreenshot', { format: 'jpeg', quality: 55 }),
      new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('Ekran görüntüsü alınamadı')), 10000); }),
    ]).finally(() => clearTimeout(timer));
    return `data:image/jpeg;base64,${r.data}`;
  }
}
