import { createElement as h, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("@/app/fonts/fonts", () => ({ default: { style: { fontFamily: "Hanken" }, className: "" } }));

import createCache from "@emotion/cache";
import { CacheProvider } from "@emotion/react";
import * as Mui from "@mui/material";
import { createSvgIcon as muiIcon } from "@mui/material/utils";
import { ThemeProvider } from "@mui/material/styles";
import * as ui from "@/components/ui";
import { createSvgIcon as ownIcon } from "@/components/ui/muiUtils";
import { putStyles } from "@/components/ui/style";
import { cache as ownCache } from "@/core/theme/cache";
import theme from "@/core/theme/theme";

/** What a browser of this width makes of the rules: selector -> its last word on each property. */
function seenAt(width: number, css: string) {
  const seen: Record<string, [string, string][]> = {};
  const put = (selector: string, body: string) => {
    const list = (seen[selector] ??= []);
    body.split(";").filter(Boolean).forEach((line) => {
      const at = line.indexOf(":");
      const [name, value] = [line.slice(0, at), line.slice(at + 1)];
      const old = list.findIndex(([known]) => known === name);
      if (old >= 0) list.splice(old, 1);
      list.push([name, value]);
    });
  };
  const read = (text: string, on: boolean, media: string) => {
    for (let at = 0; at < text.length; ) {
      const open = text.indexOf("{", at);
      if (open < 0) return;
      const head = text.slice(at, open).trim();
      let depth = 1;
      let end = open + 1;
      for (; depth; end += 1) depth += text[end] === "{" ? 1 : text[end] === "}" ? -1 : 0;
      const body = text.slice(open + 1, end - 1);
      const min = head.match(/^@media \(min-width:\s*(\d+)px\)$/);
      if (min) read(body, on && width >= Number(min[1]), media);
      else if (head.startsWith("@")) read(body, on, media + head);
      else if (on) put((media + " " + head).trim(), body);
      at = end;
    }
  };
  read(css, true, "");
  return Object.fromEntries(Object.entries(seen).filter(([, list]) => list.length));
}

/** The element as it is written, and the styles behind its class. */
function look(element: ReactElement, own: boolean) {
  const cache = own ? ownCache : createCache({ key: "css" });
  cache.compat = true;
  const html = renderToStaticMarkup(own ? element : h(CacheProvider, { value: cache }, h(ThemeProvider, { theme }, element)));
  putStyles();
  const tags = Array.from(html.matchAll(/<([a-z0-9]+)((?: [\w-]+(?:="[^"]*")?)*)/g), ([, tag, attributes]) => {
    const found = Array.from(attributes.matchAll(/ ([\w-]+)(?:="([^"]*)")?/g), ([, name, value]) => [name, value ?? ""]);
    const names = (found.find(([name]) => name === "class")?.[1] ?? "").split(" ").filter(Boolean);
    const mine = names.find((name) => name.startsWith(cache.key + "-"));
    const css = mine ? String(cache.inserted[mine.slice(cache.key.length + 1)] ?? "").replaceAll("." + mine, ".x") : "";
    return {
      tag,
      attributes: Object.fromEntries(found.filter(([name]) => name !== "class" && name !== "data-testid").sort()),
      names: Array.from(new Set(names)).filter((name) => name !== mine && !/^MuiTypography-(alignCenter|alignRight|gutterBottom|noWrap)$/.test(name)).sort(),
      css: [400, 700, 1000, 1300, 1600].map((width) => seenAt(width, css)),
    };
  });
  return { tags, text: html.replace(/<[^>]+>/g, "") };
}
const same = (name: "Box" | "Stack" | "Typography" | "ButtonBase" | "IconButton", props: any, ...children: any[]) =>
  expect(look(h((ui as any)[name], props, ...children), true)).toEqual(look(h((Mui as any)[name], props, ...children), false));

describe("the app's light blocks look exactly like MUI's", () => {
  it("Box", () => {
    same("Box", null, "text");
    same("Box", { sx: { p: 1, px: { xs: 1, md: 3 }, bgcolor: "background.paper", border: 1, borderColor: "divider", borderRadius: 3 }, title: "x" });
    same("Box", { sx: { display: { xs: "none", md: "flex" }, "&:hover .row-action": { opacity: 1, maxWidth: 40 }, "& svg": { fontSize: { xs: 20, md: 16 } }, "@media print": { display: "none" }, mx: "auto", width: 0.5, zIndex: "modal", boxShadow: 1 } });
    same("Box", { component: "a", href: "/x", className: "row-action", sx: [{ color: "text.secondary" }, false, { color: "error.main" }, undefined] });
    same("Box", { sx: { transition: undefined, m: 0, typography: "caption", fontWeight: "bold" }, "data-entry-row": "7" });
  });

  it("Stack", () => {
    same("Stack", null, h("p"), h("p"));
    same("Stack", { direction: "row", spacing: 1, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }, h("p"), h("p"));
    same("Stack", { direction: { xs: "column", sm: "row" }, spacing: { xs: 0.75, md: 1.25 }, sx: { mb: 2, flexWrap: "nowrap" } }, h("p"), h("p"));
    same("Stack", { direction: { xs: "column-reverse", md: "row" }, spacing: 2 }, h("p"));
    same("Stack", { spacing: { xs: 1, sm: 2 } }, h("p"));
    same("Stack", { gap: 1, columnGap: { xs: 1, md: 1.5 }, rowGap: 0.75, component: "span", role: "group" }, h("p"));
    same("Stack", { direction: "row", divider: h("hr"), gap: "10px" }, h("p", { key: 1 }), null, h("p", { key: 2 }));
  });

  it("Typography", () => {
    for (const variant of ["h1", "h3", "h4", "h5", "h6", "subtitle1", "subtitle2", "body1", "body2", "caption", "overline", "button", "inherit"]) same("Typography", { variant }, "text");
    same("Typography", { noWrap: true, color: "text.secondary", title: "x" }, "text");
    same("Typography", { color: "error", align: "right", gutterBottom: true, component: "label", htmlFor: "a" }, "text");
    same("Typography", { color: "green", fontWeight: 700, component: "span", sx: { fontSize: { xs: 14.5, md: 13 }, fontWeight: 600 } }, "text");
    same("Typography", { color: "inherit", sx: [{ ml: 0.5 }, { ml: 1 }] }, "text");
  });

  it("IconButton, but for the way a key press rings it", () => {
    const ring = (own: boolean, props: any) => {
      const one = look(h((own ? ui.IconButton : Mui.IconButton) as any, props, h("i")), own);
      // A real button is in the Tab order without it.
      delete one.tags[0].attributes.tabindex;
      one.tags[0].css.forEach((width) => Object.values(width).forEach((list) => list.splice(0, list.length, ...list.filter(([name]) => name !== "outline"))));
      return one;
    };
    for (const props of [{}, { size: "small" }, { size: "large", disabled: true }, { color: "error" }, { color: "inherit", edge: "end", size: "small" }, { sx: { width: 40, color: "text.primary" }, "aria-label": "Sort" }]) {
      expect(ring(true, props)).toEqual(ring(false, props));
    }
  });

  it("icons", () => {
    const path = h("path", { d: "M0 0" });
    const Own = ownIcon(path, "Add") as any;
    const Old = muiIcon(path, "Add") as any;
    for (const props of [{}, { fontSize: "small" }, { fontSize: "inherit", color: "action" }, { color: "error", sx: { fontSize: { xs: 19, md: 15 }, color: "text.secondary" } }, { titleAccess: "Locked", className: "chevron" }, { color: "disabled", fontSize: "large" }]) {
      expect(look(h(Own, props), true)).toEqual(look(h(Old, props), false));
    }
  });
});

describe("the plain button", () => {
  const html = (props: any) => renderToStaticMarkup(h(ui.ButtonBase as any, props, "x"));
  it("is a button that sends no form, or the link it is given", () => {
    expect(html({})).toMatch(/^<button class="MuiButtonBase-root [^"]+" type="button">x/);
    expect(html({ type: "submit" })).toContain('type="submit"');
    expect(html({ disabled: true })).toMatch(/^<button class="MuiButtonBase-root Mui-disabled [^"]+" type="button" disabled="">/);
    expect(html({ component: "a", href: "/docs" })).toMatch(/^<a class="MuiButtonBase-root [^"]+" href="\/docs">/);
  });
});

describe("a tip", () => {
  const html = (title: string, props = {}) => renderToStaticMarkup(h(ui.Tip, { title } as any, h("button", props)));
  it("goes with its button, and names one without a name", () => {
    expect(html("Close")).toBe('<button data-tip="Close" aria-label="Close"></button>');
    expect(html("Close (Esc)", { "aria-label": "Close" })).toBe('<button aria-label="Close" data-tip="Close (Esc)"></button>');
    expect(html("")).toBe("<button></button>");
  });
});

it("a style with a function in it is worked out each time", () => {
  const at = (color: string) => renderToStaticMarkup(h(ui.Box, { sx: { color: () => color } } as any));
  expect(at("red")).not.toBe(at("green"));
});
