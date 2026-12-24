import { Driver } from './core/driver.js';
import { shouldBlock } from './core/guard.js';

export class CdpDriver extends Driver {
  constructor(tabId) {
    super();
    this.target = { tabId };
    this.cancelled = false;
    this.urls = new Map();
    this.waiters = [];
    this.handler = (src, method, params) => { if (src.tabId === tabId) this.onEvent(method, params); };
  }

  send(method, params = {}) { return chrome.debugger.sendCommand(this.target, method, params); }

  async attach() {
    await chrome.debugger.attach(this.target, '1.3');
    chrome.debugger.onEvent.addListener(this.handler);
    for (const m of ['Page.enable', 'Runtime.enable', 'Network.enable']) await this.send(m);
    await this.send('Fetch.enable', { patterns: [{ urlPattern: '*', requestStage: 'Request' }] });
  }

  async detach() {
    chrome.debugger.onEvent.removeListener(this.handler);
    await chrome.debugger.detach(this.target).catch(() => {});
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

  async q(op, s, x) {
    if (this.cancelled) throw new Error('Test kullanıcı tarafından durduruldu');
    return super.q(op, s, x);
  }

  async resetSession(vp) {
    if (this.cancelled) throw new Error('Test kullanıcı tarafından durduruldu');
    await this.send('Page.navigate', { url: 'about:blank' });
    await this.sleep(300);
    const origin = new URL(this.baseUrl).origin;
    await this.send('Storage.clearDataForOrigin', { origin, storageTypes: 'cookies,local_storage,session_storage,indexeddb,cache_storage,service_workers' });
    await this.send('Emulation.setDeviceMetricsOverride', { width: vp.width, height: vp.height, deviceScaleFactor: vp.mobile ? 2 : 1, mobile: !!vp.mobile });
    await this.send('Emulation.setTouchEmulationEnabled', { enabled: !!vp.mobile, maxTouchPoints: vp.mobile ? 5 : 1 });
    await this.send('Emulation.setUserAgentOverride', { userAgent: vp.userAgent || '', ...(vp.userAgent ? { platform: 'Android' } : {}) });
  }

  async _eval(expression) {
    const r = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  }

  async _navigate(url) {
    if (this.cancelled) throw new Error('Test kullanıcı tarafından durduruldu');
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
    const r = await this.send('Page.captureScreenshot', { format: 'jpeg', quality: 55 });
    return `data:image/jpeg;base64,${r.data}`;
  }
}
