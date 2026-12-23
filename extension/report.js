const id = new URLSearchParams(location.search).get('id');
const html = (await chrome.storage.local.get(`report:${id}`))[`report:${id}`];
const frame = document.getElementById('frame');
if (!html) {
  document.getElementById('title').textContent = 'Rapor bulunamadı';
} else {
  frame.srcdoc = html;
  frame.addEventListener('load', () => { document.title = frame.contentDocument?.title || document.title; document.getElementById('title').textContent = document.title; });
  document.getElementById('download').addEventListener('click', () => {
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([html], { type: 'text/html' })), download: `magaza-test-raporu-${id}.html` });
    a.click();
  });
  document.getElementById('print').addEventListener('click', () => frame.contentWindow.print());
}
