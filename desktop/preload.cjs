const { contextBridge, ipcRenderer } = require('electron');

const call = (ch) => (...a) => ipcRenderer.invoke(ch, ...a);

contextBridge.exposeInMainWorld('qa', {
  meta: call('meta'),
  getSettings: call('settings:get'),
  setSettings: call('settings:set'),
  startFlow: call('flow:start'),
  stop: call('job:stop'),
  listSnapshots: call('snapshot:list'),
  takeSnapshot: call('snapshot:take'),
  deleteSnapshot: call('snapshot:delete'),
  compareMigration: call('migration:compare'),
  listReports: call('reports:list'),
  openReport: call('report:open'),
  showReportFolder: call('report:folder'),
  saveReportPdf: call('report:pdf'),
  saveReportCsv: call('report:csv'),
  onShot: (fn) => { ipcRenderer.on('shot', (_e, s) => fn(s)); },
  onStatus: (fn) => { ipcRenderer.on('status', (_e, s) => fn(s)); },
});
