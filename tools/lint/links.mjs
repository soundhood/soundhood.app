// Every address a built file points at.
import { attr, pageTree, walk } from "./pages.mjs";

export const OWN = "https://soundhood.app";
/** The only other places the site may point at. api.github.com is read while building, never by a page. */
export const ALLOWED_HOSTS = new Set(["github.com", "ko-fi.com", "proton.me"]);

const ADDRESS_ATTRS = new Set(["href", "src", "srcset", "poster", "action", "formaction", "data", "cite", "background", "ping", "manifest", "xlink:href", "content", "imagesrcset"]);

/** The addresses in one CSS text: url(...) and @import. */
export function cssAddresses(css) {
  const out = [];
  for (const m of css.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)'"]*?))\s*\)/gi)) out.push(m[1] ?? m[2] ?? m[3]);
  for (const m of css.matchAll(/@import\s+(?:"([^"]+)"|'([^']+)')/gi)) out.push(m[1] ?? m[2]);
  return out;
}

/** The addresses a script could reach: what it fetches, and any address written in it. */
export function scriptAddresses(js) {
  const out = [];
  for (const m of js.matchAll(/\b(?:fetch|importScripts|import|WebSocket|EventSource|Worker|sendBeacon|XMLHttpRequest)\s*\(\s*["'`]([^"'`]+)/g)) out.push(m[1]);
  for (const m of js.matchAll(/(?:https?|wss?):\/\/[^\s"'`)<>\\]+/g)) out.push(m[0]);
  for (const m of js.matchAll(/["'`](\/\/[a-z0-9.-]+\.[a-z]{2,}[^"'`]*)/gi)) out.push(m[1]);
  return out;
}

/** The addresses in one page, each with where it stood: [{ value, where, nav }]. */
export function htmlAddresses(html) {
  const out = [];
  walk(pageTree(html), (node) => {
    for (const a of node.attrs ?? []) {
      if (a.name === "style") for (const v of cssAddresses(a.value)) out.push({ value: v, where: `<${node.tagName} style>` });
      if (!ADDRESS_ATTRS.has(a.name)) {
        for (const v of cssAddresses(a.value)) out.push({ value: v, where: `<${node.tagName} ${a.name}>` });
        continue;
      }
      if (a.name === "content") {
        if (!/^(?:https?:)?\/\//.test(a.value)) continue;
        out.push({ value: a.value, where: `<meta ${attr(node, "property") ?? attr(node, "name") ?? ""}>` });
        continue;
      }
      if (a.name === "srcset" || a.name === "imagesrcset") {
        for (const part of a.value.split(",")) out.push({ value: part.trim().split(/\s+/)[0], where: `<${node.tagName} ${a.name}>` });
        continue;
      }
      // A link the visitor follows, as against something the page loads by itself.
      const nav = node.tagName === "a" && a.name === "href";
      out.push({ value: a.value, where: `<${node.tagName} ${a.name}>`, nav });
    }
    const text = () => (node.childNodes ?? []).map((c) => c.value ?? "").join("");
    if (node.tagName === "script") for (const v of scriptAddresses(text())) out.push({ value: v, where: "<script>" });
    if (node.tagName === "style") for (const v of cssAddresses(text())) out.push({ value: v, where: "<style>" });
  });
  return out;
}

/**
 * What is wrong with one address, or null. `nav` addresses may go to the allowed places; anything a
 * page loads by itself must come from the site.
 */
export function addressProblem({ value, where, nav }) {
  const v = value.trim();
  if (v === "" || v.startsWith("#")) return null;
  if (/^(?:mailto:hello@soundhood\.app)$/i.test(v)) return null;
  if (/^data:image\//i.test(v)) return null;
  let url;
  try {
    url = new URL(v, OWN + "/");
  } catch {
    return `${where}: cannot read the address ${v}`;
  }
  if (url.origin === OWN) return null;
  if (url.protocol !== "https:") return `${where}: ${v} is neither this site nor https`;
  if (!ALLOWED_HOSTS.has(url.hostname)) return `${where}: ${v} points off the site`;
  if (!nav) return `${where}: ${v} would be loaded from another site`;
  return null;
}
