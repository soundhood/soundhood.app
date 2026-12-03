// Reading a built page: its tree, its text, its blocks.
import { parse } from "parse5";

// As a browser without scripts reads it, so that what stands in <noscript> is seen too.
export const pageTree = (html) => parse(html, { scriptingEnabled: false });

/** Calls `visit(node, ancestors)` for every node, outermost first. */
export function walk(node, visit, ancestors = []) {
  visit(node, ancestors);
  for (const child of node.childNodes ?? []) walk(child, visit, [...ancestors, node]);
  if (node.content) walk(node.content, visit, [...ancestors, node]);
}

export const attr = (node, name) => node.attrs?.find((a) => a.name === name)?.value;
export const hasClass = (node, name) => (attr(node, "class") ?? "").split(/\s+/).includes(name);

const SILENT = new Set(["script", "style"]);
const BLOCK = new Set(["p", "h1", "h2", "h3", "h4", "li", "summary", "td", "th", "div", "section", "details", "a", "figcaption", "dt", "dd", "title"]);
/** Attributes a visitor reads or hears. */
const SPOKEN = ["alt", "aria-label", "aria-description", "title", "placeholder", "label", "summary"];

/** The words a visitor reads (or hears) in `node`. */
export function textOf(node, skip = () => false) {
  let out = "";
  walk(node, (n, up) => {
    if ([n, ...up].some((a) => SILENT.has(a.tagName) || skip(a))) return;
    if (BLOCK.has(n.tagName)) out += "\n";
    if (n.nodeName === "#text") out += n.value;
    if (n.tagName === "br") out += " ";
    for (const name of SPOKEN) if (attr(n, name)) out += `\n${attr(n, name)}\n`;
    if (n.tagName === "input" && attr(n, "value")) out += `\n${attr(n, "value")}\n`;
    if (n.tagName === "meta" && /^(description|author|keywords|og:|twitter:)/.test(attr(n, "name") ?? attr(n, "property") ?? "")) out += `\n${attr(n, "content") ?? ""}\n`;
  });
  return out.replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();
}

/** Every attribute value of a page, decoded, except inside what `skip` says. */
export function attributeValues(node, skip = () => false) {
  const out = [];
  walk(node, (n, up) => {
    if ([n, ...up].some(skip)) return;
    for (const a of n.attrs ?? []) out.push(a.value);
    if (n.nodeName === "#comment") out.push(n.data);
  });
  return out;
}

/** The strings a stylesheet puts on the page with `content`. */
export const cssContent = (css) =>
  [...css.matchAll(/(?<![\w-])content\s*:\s*((?:"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[^;}"'])*)/g)].flatMap((m) =>
    [...m[1].matchAll(/"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'/g)].map((s) =>
      (s[1] ?? s[2]).replace(/\\([0-9a-f]{1,6})\s?/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16))),
    ),
  );

/** The first node `test` is true for, or null. */
export function find(node, test) {
  let hit = null;
  walk(node, (n) => {
    if (!hit && test(n)) hit = n;
  });
  return hit;
}

/** Every node `test` is true for. */
export function findAll(node, test) {
  const out = [];
  walk(node, (n) => test(n) && out.push(n));
  return out;
}
