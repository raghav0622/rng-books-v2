import { STATEMENTS_LOOK } from "@/core/report/statementsLook";

/**
 * What is seen first: the app's frame with light shapes for what is still coming.
 * It stands in the HTML itself, without React and without MUI, so it is there
 * before the app's files are; core/navigation/starting.tsx takes it away.
 * The measures are those of core/layout/DashboardLayout.
 */

const bone = (width: string, height: number, more = "") => `<i style="width:${width};height:${height}px;${more}"></i>`;
const many = (count: number, draw: (index: number) => string) => Array.from({ length: count }, (_, index) => draw(index)).join("");
/** The mark of the app, as in core/layout/BrandMark. */
const mark = (size: number) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 34 34"><rect width="16" height="16" rx="5" fill="#DCD0B8"/><rect x="18" width="16" height="16" rx="5" fill="#AAB5A6"/><rect y="18" width="16" height="16" rx="5" fill="#B3A9A1"/><rect x="18" y="18" width="16" height="16" rx="5" fill="#C9B4A1"/></svg>`;

export const BOOT_HTML =
  `<div class="b-side"><p class="b-name">${mark(34)}<span>${bone("88px", 15)}${bone("112px", 10)}</span></p>` +
  many(8, (index) => `<p class="b-link">${bone("21px", 21)}${bone(`${62 + ((index * 23) % 40)}px`, 13)}</p>`) +
  `<div class="b-new"></div></div><div class="b-page">` +
  `<div class="b-top">${mark(30)}${bone("132px", 20)}<b></b>${bone("40px", 40)}${bone("40px", 40)}</div>` +
  `<div class="b-body">${bone("min(100%,340px)", 40)}<div class="b-wall">` +
  many(56, (index) => `<div>${bone(`${42 + ((index * 17) % 30)}%`, 14)}${many(1 + ((index * 5) % 3), () => "<u></u>")}</div>`) +
  `</div></div></div><div class="b-bar"><u></u></div>`;

export const BOOT_CSS = `
#boot{position:fixed;inset:0;z-index:-1;overflow:hidden;background:#FFFFFF}
html[data-shown] #boot{display:none}
#boot i,#boot u,#boot svg{display:block;flex-shrink:0}
#boot i{border-radius:6px;background:#EBE8E3}
#boot p{display:flex;align-items:center;margin:0}
.b-side{display:none;position:absolute;inset:0 auto 0 0;width:216px;box-sizing:border-box;padding:12px 10px;border-right:1px solid #ECE9E5}
#boot .b-name{gap:10px;padding:6px 8px;margin-bottom:12px}
.b-name i+i{margin-top:6px}
#boot .b-link{gap:12px;height:44px;margin-bottom:2px;padding:0 12px}
.b-new{height:48px;margin-top:10px;border-radius:16px;background:#655D54}
.b-top{display:flex;align-items:center;gap:8px;box-sizing:border-box;height:56px;padding:0 8px 0 13px}
#boot .b-top i,#boot .b-body>i{border-radius:12px;background:#F5F4F1}
.b-top b{flex:1}
.b-body{padding:6px 8px}
.b-wall{margin-top:6px;column-width:max(144px,24vw);column-gap:6px;max-height:calc(100vh - 112px);max-height:calc(100dvh - 112px);overflow:hidden}
.b-wall div{break-inside:avoid;margin-bottom:6px;padding:10px 6px 6px;border-radius:16px;background:#F5F4F1}
.b-wall i{margin:0 5px 9px}
.b-wall u{height:40px;margin-top:3px;border-radius:11px;background:#fff}
html[data-table] .b-wall{column-gap:0;column-rule:1px solid #D9D5CE;border:1px solid #D9D5CE;border-radius:11px}
html[data-table] .b-wall div{margin:0;padding:0;border-radius:0;background:none}
html[data-table] .b-wall i{width:100%!important;height:30px!important;margin:0;border-radius:0;background:#F5F4F1}
html[data-table] .b-wall u{height:29px;margin:0;border-top:1px solid #ECE9E5;border-radius:0}
.b-bar{position:absolute;left:8px;right:8px;bottom:calc(8px + env(safe-area-inset-bottom));height:62px;box-sizing:border-box;max-width:560px;margin:auto;padding:5px;border-radius:22px;background:#fff;box-shadow:0 0 0 1px #ECE9E5,0 12px 24px -12px rgba(44,40,36,.5)}
.b-bar u{width:18%;height:52px;margin-left:auto;border-radius:17px;background:#655D54}
@media(min-width:900px){.b-side{display:block}.b-page{margin-left:216px}.b-top{height:64px;padding:0 20px}#boot .b-top svg{display:none}.b-body{padding:8px 20px}.b-wall{margin-top:8px;column-width:230px}.b-bar{display:none}}
@media(prefers-reduced-motion:no-preference){.b-wall,.b-side i,.b-body>i{animation:b-wait 1.6s ease-in-out .4s infinite}@keyframes b-wait{50%{opacity:.5}}}
`;

/**
 * Runs before anything is drawn. The docs, and a device where nobody has signed
 * in, do not begin with the books' frame; the Statements begin with a table when
 * they are shown as one.
 */
export const BOOT_SCRIPT = `try{const d=document.documentElement.dataset,p=location.pathname;if(p==="/docs"||!localStorage.getItem("rng-books:person"))d.shown="";else if(/^\\/company\\/[^/]+\\/?$/.test(p)&&localStorage.getItem("${STATEMENTS_LOOK}")!=="cards")d.table=""}catch(e){}`;
