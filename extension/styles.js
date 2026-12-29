globalThis.BM_CSS = `
:host{all:initial}
*{box-sizing:border-box}
[hidden]{display:none!important}
.app,.pill{--bg:#f3f4f1;--panel:#fff;--ink:#191c1a;--dim:#626a65;--line:#d9ddd8;--accent:#0b6b4b;--on:#fff;--deal:#a23b10;
 font:14px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--ink);color-scheme:light}
@media(prefers-color-scheme:dark){.app,.pill{--bg:#141715;--panel:#1e2220;--ink:#eceeec;--dim:#9ba49e;--line:#333936;--accent:#5fce9f;--on:#0c1b14;--deal:#ff9d70;color-scheme:dark}}
.app{position:fixed;inset:0;z-index:2147483000;background:var(--bg);display:grid;grid-template:auto 1fr/264px 1fr}
button,input,select{font:inherit;color:inherit}
button{cursor:pointer;background:none;border:0;padding:0}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
header{grid-column:1/-1;display:flex;gap:10px;align-items:center;padding:12px 20px;background:var(--panel);border-bottom:1px solid var(--line)}
header form{flex:1;display:flex;gap:8px;max-width:760px}
input[type=text],input[type=search],input[type=number],select{width:100%;min-width:0;padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:var(--bg)}
header input[type=search]{font-size:17px;padding:10px 14px}
.btn{padding:9px 14px;border:1px solid var(--line);border-radius:8px;background:var(--panel);white-space:nowrap}
.btn:hover{border-color:var(--accent)}
.go{background:var(--accent);color:var(--on);border-color:var(--accent);font-weight:600}
.spacer{flex:1}
aside{overflow:auto;padding:18px 20px;border-right:1px solid var(--line);display:flex;flex-direction:column;gap:16px}
.field{display:flex;flex-direction:column;gap:5px}
.field>span,h2{font-size:13px;font-weight:600;margin:0}
.row{display:flex;gap:8px;align-items:center}
.check{display:flex;gap:8px;align-items:flex-start;cursor:pointer}
.check input{accent-color:var(--accent);margin:3px 0 0}
.checks{display:flex;flex-direction:column;gap:8px}
.hint,.field>.hint{color:var(--dim);font-size:12.5px;font-weight:400}
.saved{display:flex;flex-direction:column;gap:2px}
.saved .row button:first-child{flex:1;text-align:left;padding:5px 0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.saved .row button:first-child:hover{color:var(--accent);text-decoration:underline}
.x{color:var(--dim);padding:4px 7px;border-radius:6px}.x:hover{color:var(--ink);background:var(--line)}
main{overflow:auto;padding:16px 20px 60px}
.bar{display:flex;gap:8px 16px;align-items:center;flex-wrap:wrap;margin-bottom:14px}
.bar select{width:auto}
.count{font-size:17px;font-weight:650}
.link{color:var(--accent);text-decoration:underline;text-underline-offset:2px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(205px,1fr));gap:18px 14px}
.card{position:relative;min-width:0}
.card a{display:block;color:inherit;text-decoration:none}
.pic{aspect-ratio:1;width:100%;object-fit:cover;border-radius:10px;background:var(--line);display:block}
.price{font-size:18px;font-weight:700;margin-top:7px;font-variant-numeric:tabular-nums}
.price s{font-size:13px;font-weight:400;color:var(--dim);margin-left:6px}
.title{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.card a:hover .title{text-decoration:underline}
.meta{color:var(--dim);font-size:12.5px}
.deal{color:var(--deal);font-size:12.5px;font-weight:600}
.new{position:absolute;top:8px;left:8px;background:var(--accent);color:var(--on);font-size:12px;font-weight:650;padding:2px 8px;border-radius:6px}
.tools{position:absolute;top:8px;right:8px;display:flex;gap:6px}
.tools button{background:var(--panel);border-radius:7px;padding:4px 9px;font-size:12.5px;box-shadow:0 1px 4px #0004;opacity:0}
.card:hover .tools button,.tools button:focus-visible,.tools .on{opacity:1}
.tools .on{background:var(--accent);color:var(--on)}
@media(hover:none){.tools button{opacity:1}}
.end{text-align:center;color:var(--dim);padding:34px 0;display:flex;flex-direction:column;gap:12px;align-items:center}
.pill{position:fixed;right:20px;bottom:20px;z-index:2147483000;background:var(--accent);color:var(--on);padding:11px 18px;border-radius:10px;font-weight:600;box-shadow:0 3px 14px #0005}
.ftoggle{display:none}
@media(max-width:760px){
 .app{grid-template:auto auto 1fr/1fr}
 header{flex-wrap:wrap;padding:10px 12px}header form{flex-basis:100%}.spacer{display:none}
 .ftoggle{display:block}
 aside{display:none;border-right:0;border-bottom:1px solid var(--line);max-height:55vh;padding:14px 12px}
 .app.filters aside{display:flex}
 main{grid-row:3;padding:12px}
 .grid{grid-template-columns:repeat(auto-fill,minmax(150px,1fr))}
}`;
