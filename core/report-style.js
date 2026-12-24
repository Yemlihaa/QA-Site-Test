export const REPORT_CSS = `
:root{--ink:#10203a;--mute:#58677f;--line:#d5dce6;--bg:#eef1f5;--card:#fff;--desk:#1d4ed8;--mob:#ffc21a;--ok:#12805c;--fail:#d3222a;--warn:#a85b00;
--sign:Bahnschrift,"DIN Alternate","Segoe UI Variable Display","Segoe UI",system-ui,sans-serif}
*{box-sizing:border-box}html{scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.55 "Segoe UI Variable Text","Segoe UI",system-ui,-apple-system,sans-serif}
main{max-width:1160px;margin:0 auto;padding:40px 28px 72px}
h1,h2,h3{font-family:var(--sign);text-wrap:balance}
h1{font-size:46px;line-height:1.08;font-weight:600;margin:6px 0 10px;letter-spacing:-.01em}
h2{font-size:25px;line-height:1.2;font-weight:600;margin:52px 0 4px}h3{font-size:18px;line-height:1.3;font-weight:600;margin:0}
p{margin:0}a{color:inherit}.sub{color:var(--mute);max-width:70ch}.lead{font-size:17px;max-width:66ch}
.site{font-weight:600;overflow-wrap:anywhere}.facts{display:flex;flex-wrap:wrap;gap:4px 22px;color:var(--mute);font-size:14px;margin-top:14px}
.signs{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:14px;margin-top:28px}
.sign{border-radius:14px;padding:20px 22px;background:var(--ink);color:#fff}
.sign.desktop{background:var(--desk)}.sign.mobile{background:var(--mob);color:var(--ink)}
.sign .top{display:flex;align-items:center;gap:12px;font:600 21px/1.2 var(--sign)}.sign svg{width:30px;height:30px;flex:none}
.sign .res{margin-inline-start:auto}.sign p{margin-top:12px;font-size:14px}
.bar{display:flex;gap:3px;height:10px;margin-top:16px}.bar i{display:block;border-radius:3px;min-width:4px}
.bar .ok{background:currentColor}.bar .fail{background:var(--fail);outline:2px solid #fff}.bar .stopped{background:currentColor;opacity:.62}.bar .skipped{border:1.5px solid currentColor;opacity:.65}
.map{background:var(--card);border-radius:14px;padding:22px 24px 18px;margin-top:16px;overflow-x:auto}
.map .grid{display:grid;gap:14px 22px;min-width:820px;align-items:center}
.map .leg{font:600 14px/1.25 var(--sign);align-self:end}
.map .vp{display:flex;align-items:center;gap:8px;font:600 15px/1.2 var(--sign)}.map .vp svg{width:20px;height:20px}
.track{display:flex;justify-content:space-between;align-items:center;position:relative;height:26px}
.track:before{content:"";position:absolute;inset:10px 6px;border-radius:3px;background:var(--desk)}.track.mobile:before{background:var(--mob)}
.dot{position:relative;width:16px;height:16px;border-radius:50%;background:#fff;border:3px solid var(--ok);flex:none}
.dot.ok{background:var(--ok)}.dot.fail{width:24px;height:24px;background:var(--fail);border-color:#fff;outline:2px solid var(--fail)}
.dot.stopped{background:var(--ink);border-color:var(--ink);border-radius:4px}.dot.skipped{border-color:#8b98ab}
a.dot:focus-visible,summary:focus-visible{outline:3px solid var(--ink);outline-offset:3px}
.key{display:flex;flex-wrap:wrap;gap:6px 20px;margin-top:18px;font-size:13px;color:var(--mute)}.key span{display:flex;align-items:center;gap:7px}.key .dot{width:13px;height:13px;outline:0}.key .dot.fail{border-color:var(--fail)}
.prob{display:grid;grid-template-columns:44px minmax(0,1fr) auto;gap:0 18px;background:var(--card);border-radius:14px;padding:22px 24px;margin-top:12px;break-inside:avoid}
.num{width:36px;height:36px;border-radius:50%;background:var(--fail);color:#fff;display:grid;place-items:center;font:600 18px/1 var(--sign)}
.num.w{background:var(--warn)}.prob p{margin-top:6px;max-width:62ch}.prob .todo{font-weight:600}
.tags{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.tag{display:inline-flex;align-items:center;gap:5px;border-radius:6px;padding:2px 9px;font-size:13px;font-weight:600;background:#e3e8ef;color:var(--ink)}th .which{display:block;margin-top:4px;white-space:nowrap}
.tag svg{width:14px;height:14px}.tag.desktop{background:var(--desk);color:#fff}.tag.mobile{background:var(--mob)}
.shots{display:flex;gap:10px;align-items:flex-start}.shots img{display:block;border-radius:8px;border:1px solid var(--line);max-height:230px;max-width:300px}
.calm{background:var(--card);border-radius:14px;padding:20px 24px;margin-top:12px}
.why{list-style:none;padding:4px 24px;margin:12px 0 0;background:var(--card);border-radius:14px}.why li{display:grid;grid-template-columns:84px minmax(0,1fr);gap:16px;padding:14px 0;border-top:1px solid var(--line)}.why li:first-child{border:0}
.why b{font:600 18px/1.3 var(--sign)}.why small{display:block;color:var(--mute);font-size:14px}
details>summary{cursor:pointer}.legbox{background:var(--card);border-radius:14px;margin-top:12px;overflow:hidden}
.legbox>summary{display:flex;align-items:center;gap:14px;padding:16px 22px;list-style:none;font:600 18px/1.3 var(--sign)}.legbox>summary::-webkit-details-marker{display:none}
.legbox>summary:after{content:"";width:9px;height:9px;border:solid var(--mute);border-width:0 2px 2px 0;transform:rotate(45deg);margin:-4px 4px 0 auto;flex:none}.legbox[open]>summary:after{transform:rotate(225deg);margin-top:4px}
.legbox>summary small{font:14px/1.3 "Segoe UI Variable Text","Segoe UI",sans-serif;color:var(--mute)}.legbox>summary small.bad{color:var(--fail);font-weight:600}
.scroll{overflow-x:auto}table{width:100%;border-collapse:collapse}th,td{padding:11px 22px;border-top:1px solid var(--line);text-align:start;vertical-align:top}
th{font-size:13px;color:var(--mute);font-weight:600}td:first-child{width:32%;font-weight:600}tr:target td{background:#fff6d6}
.st{display:inline-flex;align-items:center;gap:8px;font-weight:600}.st .dot,.st .dot.fail{width:13px;height:13px;outline:0}.st .dot.fail{border-color:var(--fail)}
.st.fail{color:var(--fail)}.st.skipped{color:var(--mute);font-weight:400}.none{color:var(--mute)}.diff{color:var(--fail);font-size:14px;margin-top:4px}
td details{margin-top:3px;font-size:13px}td details>summary{color:var(--mute);text-decoration:underline;text-underline-offset:3px}
dl{display:grid;grid-template-columns:auto minmax(0,1fr);gap:2px 12px;margin:8px 0}dt{color:var(--mute)}dd{margin:0;overflow-wrap:anywhere}
td img{display:block;max-width:min(100%,360px);max-height:420px;border-radius:8px;border:1px solid var(--line);margin-top:8px}
.tech{background:var(--card);border-radius:14px;padding:14px 22px;margin-top:12px}.tech summary{font-weight:600}
.tech ul{margin:12px 0 0;padding:0;list-style:none}.tech li{padding:8px 0;border-top:1px solid var(--line);font:12.5px/1.5 Consolas,ui-monospace,monospace;overflow-wrap:anywhere}
code{font:12.5px/1.5 Consolas,ui-monospace,monospace;overflow-wrap:anywhere}
.pill{display:inline-block;border-radius:6px;padding:1px 9px;font-size:13px;font-weight:600;background:#e3e8ef}.pill.ok{color:var(--ok);background:#def2ea}.pill.fail{color:#fff;background:var(--fail)}.pill.warn{color:#6f3c00;background:#ffe9bf}
@media (max-width:760px){main{padding:24px 16px 48px}h1{font-size:34px}.prob{grid-template-columns:44px minmax(0,1fr)}.shots{grid-column:2;margin-top:12px;flex-wrap:wrap}th,td{padding:10px 14px}}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
@media print{@page{size:A4 landscape;margin:10mm}body{background:#fff;font-size:12px;print-color-adjust:exact;-webkit-print-color-adjust:exact}main{max-width:none;padding:0}h1{font-size:32px}h2{margin-top:26px;break-after:avoid}
.map,.prob,.calm,.why,.legbox,.tech{border:1px solid var(--line)}.map .grid{min-width:0}.why small{font-size:11px}.legbox::details-content{content-visibility:visible;display:block;height:auto}.legbox>summary:after,td details,.tech{display:none}tr{break-inside:avoid}}
`;

export const ICONS = {
  desktop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/></svg>',
  mobile: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18.5h2"/></svg>',
};

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const page = (title, body) => `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${REPORT_CSS}</style></head><body><main>${body}</main></body></html>`;
