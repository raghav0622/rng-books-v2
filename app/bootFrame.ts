/**
 * What is seen first: the app's frame with grey bones for what is still coming.
 * It stands in the HTML itself, without React and without MUI, so it is there
 * before the app's files are; core/navigation/starting.ts takes it away.
 * The measures are those of core/layout/DashboardLayout.
 */

const bone = (width: string, height: number, more = "") => `<i style="width:${width};height:${height}px;${more}"></i>`;
const many = (count: number, draw: (index: number) => string) => Array.from({ length: count }, (_, index) => draw(index)).join("");

export const BOOT_HTML =
  `<div class="b-side">` +
  `<p>${bone("34px", 34, "border-radius:9px")}${bone("96px", 16)}</p>` +
  bone("100%", 60, "border-radius:10px;margin:14px 0 14px") +
  many(7, (index) => `<p class="b-link">${bone("20px", 20)}${bone(`${70 + ((index * 23) % 40)}px`, 13)}</p>`) +
  `</div><div class="b-page">` +
  `<div class="b-top">${bone("32px", 32, "border-radius:9px")}${bone("140px", 18)}<b></b>${bone("84px", 34, "border-radius:8px")}</div>` +
  `<div class="b-body">${bone("min(100%,320px)", 40, "border-radius:8px")}<div class="b-list">` +
  many(9, (index) => `<p>${bone("30px", 30)}<span>${bone(`${45 + ((index * 17) % 35)}%`, 13)}${bone("25%", 9)}</span>${bone("84px", 13)}</p>`) +
  `</div></div></div><div class="b-bar"></div>`;

export const BOOT_CSS = `
#boot{position:fixed;inset:0;z-index:-1;overflow:hidden;background:#F6F5F2}
html[data-shown] #boot{display:none}
#boot i{display:block;flex-shrink:0;border-radius:4px;background:#ECE9E3}
#boot p{display:flex;align-items:center;gap:10px;margin:0}
.b-side{display:none;position:absolute;inset:0 auto 0 0;width:256px;box-sizing:border-box;padding:18px 12px;background:#FAF9F7;border-right:1px solid #E6E2DA}
.b-side p{padding:0 8px}
.b-side .b-link{height:44px;padding:0 12px}
.b-top{display:flex;align-items:center;gap:10px;box-sizing:border-box;height:64px;padding:0 8px;border-bottom:1px solid #E6E2DA}
.b-top b{flex:1}
.b-body{padding:10px 8px}
.b-list{margin-top:8px;border:1px solid #E6E2DA;border-radius:12px;background:#fff}
.b-list p{padding:10px 12px}
.b-list p+p{border-top:1px solid #F0EDE7}
.b-list span{flex:1}
.b-list span i+i{margin-top:6px}
.b-bar{position:absolute;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));height:56px;max-width:560px;margin:auto;border:1px solid #E6E2DA;border-radius:20px;background:#fff}
@media(min-width:900px){.b-side{display:block}.b-page{margin-left:256px}.b-top{padding:0 24px}.b-top i:first-child{display:none}.b-body{padding:20px 24px}.b-bar{display:none}}
@media(prefers-reduced-motion:no-preference){.b-body i,.b-side i,.b-top i{animation:b-wait 1.6s ease-in-out .4s infinite}@keyframes b-wait{50%{opacity:.45}}}
`;

/** Runs before anything is drawn: the docs, and a device where nobody has signed in, do not begin with the books' frame. */
export const BOOT_SCRIPT = `try{if(location.pathname==="/docs"||!localStorage.getItem("rng-books:person"))document.documentElement.dataset.shown=""}catch(e){}`;
