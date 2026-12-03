// Reading a built page: its tree, its text, its blocks.
import { parse } from "parse5";

export const pageTree = (html) => parse(html);

/** Calls `visit(node, ancestors)` for every node, outermost first. */
export function walk(node, visit, ancestors = []) {
  visit(node, ancestors);
  for (const child of node.childNodes ?? []) walk(child, visit, [...ancestors, node]);
  if (node.content) walk(node.content, visit, [...ancestors, node]);
}

export const attr = (node, name) => node.attrs?.find((a) => a.name === name)?.value;
export const hasClass = (node, name) => (attr(node, "class") ?? "").split(/\s+/).includes(name);

const SILENT = new Set(["script", "style", "noscript", "template"]);
const BLOCK = new Set(["p", "h1", "h2", "h3", "h4", "li", "summary", "td", "th", "div", "section", "details", "a", "figcaption", "dt", "dd", "title"]);

/** The words a visitor reads (or hears) in `node`: its text, and the alt and label texts. */
export function textOf(node, skip = () => false) {
  let out = "";
  walk(node, (n, up) => {
    if ([n, ...up].some((a) => SILENT.has(a.tagName) || skip(a))) return;
    if (BLOCK.has(n.tagName)) out += "\n";
    if (n.nodeName === "#text") out += n.value;
    if (n.tagName === "img" && attr(n, "alt")) out += `\n${attr(n, "alt")}\n`;
    if (attr(n, "aria-label")) out += `\n${attr(n, "aria-label")}\n`;
    if (n.tagName === "meta" && /^(description|og:|twitter:)/.test(attr(n, "name") ?? attr(n, "property") ?? "")) out += `\n${attr(n, "content") ?? ""}\n`;
  });
  return out.replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();
}

/** The first node `test` is true for, or null. */
export function find(node, test) {
  let hit = null;
  walk(node, (n) => {
    if (!hit && test(n)) hit = n;
  });
  return hit;
}
