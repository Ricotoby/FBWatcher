globalThis.BM_CSS = `
:host{all:initial}
*{box-sizing:border-box}
[hidden]{display:none!important}
.app,.pill{--bg:#fff;--soft:#f1f3f0;--ink:#191c1a;--dim:#626a65;--line:#dde1dc;--accent:#0b6b4b;--on:#fff;--deal:#a23b10;
 font:14px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--ink);color-scheme:light}
@media(prefers-color-scheme:dark){.app,.pill{--bg:#161917;--soft:#232825;--ink:#eceeec;--dim:#9ba49e;--line:#333936;--accent:#5fce9f;--on:#0c1b14;--deal:#ff9d70;color-scheme:dark}}
.app{position:fixed;inset:0;z-index:2147483000;background:var(--bg);overflow:auto;overscroll-behavior:contain}
button,input,select{font:inherit;color:inherit}
button{cursor:pointer;background:none;border:0;padding:0}
:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
.top{position:sticky;top:0;z-index:2;background:var(--bg);border-bottom:1px solid var(--line);padding:12px 24px 10px}
.row{display:flex;gap:8px;align-items:center}
form.row{flex:1;max-width:820px}
.box{display:flex;align-items:center;gap:8px;background:var(--soft);border-radius:10px;padding:0 14px;height:44px;border:1px solid transparent}
.box:focus-within{border-color:var(--accent)}
.box input{border:0;outline:0;background:none;width:100%;min-width:0;padding:0;height:100%}
.what{flex:1}.what input{font-size:16px}
.near{width:210px;color:var(--dim)}.near input{color:var(--ink)}
.near.bad{border-color:var(--deal)}
.go{background:var(--accent);color:var(--on);font-weight:600;height:44px;padding:0 20px;border-radius:10px}
.spacer{flex:1}
.quiet{color:var(--dim);padding:8px 10px;border-radius:8px;white-space:nowrap}
form+.quiet{margin-left:auto}
.quiet:hover,.quiet.on{color:var(--ink);background:var(--soft)}
.filters{margin-top:10px;overflow-x:auto;scrollbar-width:none;padding:2px}
.chip{flex:none;height:34px;border:1px solid var(--line);border-radius:8px;background:var(--bg);padding:0 10px}
select.chip{cursor:pointer}
.chip:hover{border-color:var(--dim)}
.chip.set{border-color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent)}
.price{display:flex;align-items:center;gap:6px;color:var(--dim)}
.price input{width:58px;border:0;outline:0;background:none;color:var(--ink);appearance:textfield;-moz-appearance:textfield}
.price input::-webkit-inner-spin-button{display:none}
.chip:focus-within{border-color:var(--accent)}
.words{width:220px;outline:0}
main{padding:14px 24px 60px}
.info{color:var(--dim);margin-bottom:14px;display:flex;gap:4px 14px;flex-wrap:wrap;min-height:20px}
.info b{color:var(--ink);font-weight:650}
.link{color:var(--accent);text-decoration:underline;text-underline-offset:2px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:22px 14px}
.card{position:relative;min-width:0}
.card a{display:block;color:inherit;text-decoration:none}
.pic{aspect-ratio:1;width:100%;object-fit:cover;border-radius:10px;background:var(--soft);display:block}
.line{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-top:7px}
.line b{font-size:17px;font-variant-numeric:tabular-nums}
.line s{font-size:13px;color:var(--dim);margin-left:6px}
.dist{white-space:nowrap;font-variant-numeric:tabular-nums}
.title{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.card a:hover .title{text-decoration:underline}
.meta{color:var(--dim);font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.deal{color:var(--deal);font-size:13px;font-weight:600}
.new{position:absolute;top:8px;left:8px;background:var(--accent);color:var(--on);font-size:12px;font-weight:650;padding:2px 8px;border-radius:6px}
.tools{position:absolute;top:8px;right:8px;display:flex;gap:6px}
.tools button{width:32px;height:32px;display:grid;place-items:center;background:var(--bg);border-radius:8px;box-shadow:0 1px 4px #0004;opacity:0}
.tools svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.card:hover .tools button,.tools button:focus-visible,.tools .on{opacity:1}
.tools .on{color:var(--accent)}.tools .on svg{fill:currentColor}
@media(hover:none){.tools button{opacity:1}}
.searches{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:18px}
.searches div{display:flex;border:1px solid var(--line);border-radius:8px;overflow:hidden}
.searches button{padding:7px 10px}.searches button:hover{background:var(--soft)}
.searches button+button{color:var(--dim);padding-left:6px}
.end{text-align:center;color:var(--dim);padding:32px 0;display:flex;flex-direction:column;gap:12px;align-items:center}
.end .chip{color:var(--ink)}
.toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:var(--ink);color:var(--bg);padding:10px 16px;border-radius:10px;display:flex;gap:14px}
.toast button{font-weight:650;text-decoration:underline}
.pill{position:fixed;right:20px;bottom:20px;z-index:2147483000;background:var(--accent);color:var(--on);padding:11px 18px;border-radius:10px;font-weight:600;box-shadow:0 3px 14px #0005}
@media(max-width:820px){
 .top{padding:10px 12px 8px}main{padding:12px 12px 60px}
 .top>.row:first-child{flex-wrap:wrap}form.row{flex:1 0 100%;flex-wrap:wrap}.what{flex:1 0 100%}.near{flex:1;width:auto}.spacer{display:none}
 .grid{grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:16px 10px}
}`;
