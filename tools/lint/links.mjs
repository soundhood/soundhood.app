// Every address a built file points at.
import { attr, pageTree, walk } from "./pages.mjs";

export const OWN = "https://soundhood.app";
/** The only other places a visitor may be sent to. api.github.com is read while building, never by a page. */
export const ALLOWED_HOSTS = new Set(["github.com", "ko-fi.com", "proton.me"]);

const ADDRESS_ATTRS = new Set(["href", "src", "poster", "action", "formaction", "data", "cite", "background", "ping", "manifest", "xlink:href", "longdesc", "classid", "codebase"]);

/** The addresses in one CSS text: url(...), image-set("...") and @import. */
export function cssAddresses(css) {
  const out = [];
  for (const m of css.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)'"]*?))\s*\)/gi)) out.push(m[1] ?? m[2] ?? m[3]);
  for (const m of css.matchAll(/@import\s*(?:"([^"]+)"|'([^']+)')/gi)) out.push(m[1] ?? m[2]);
  for (const m of css.matchAll(/image-set\(((?:[^()]|\([^()]*\))*)\)/gi)) {
    for (const s of m[1].replace(/type\([^)]*\)/gi, "").matchAll(/"([^"]+)"|'([^']+)'/g)) out.push(s[1] ?? s[2]);
  }
  return out;
}

/** The addresses a script could reach: what it fetches, and any address written in it. */
export function scriptAddresses(js) {
  const out = [];
  for (const m of js.matchAll(/\b(?:fetch|importScripts|import|WebSocket|EventSource|Worker|sendBeacon|XMLHttpRequest)\s*\(\s*["'`]([^"'`]+)/g)) out.push(m[1]);
  for (const m of js.matchAll(/(?:https?|wss?):\/\/[^\s"'`)<>\\]+/gi)) out.push(m[0]);
  for (const m of js.matchAll(/["'`](\/\/[a-z0-9.-]+\.[a-z]{2,}[^"'`]*)/gi)) out.push(m[1]);
  return out;
}

/** The addresses in any other text (txt, json, manifests). */
export const textAddresses = (text) => [...text.matchAll(/(?:(?:https?|wss?|ftp):)?\/\/[a-z0-9.-]+\.[a-z]{2,}[^\s"'<>)]*/gi)].map((m) => m[0]);

/**
 * The addresses of a srcset, read as the HTML standard reads them: an address runs to the next space,
 * so it may hold a comma (a data: address does); a comma ends a candidate only after it, and not
 * inside a descriptor's parentheses.
 */
export function srcsetAddresses(value) {
  const out = [];
  let i = 0;
  while (i < value.length) {
    while (i < value.length && /[\s,]/.test(value[i])) i++;
    if (i >= value.length) break;
    let j = i;
    while (j < value.length && !/\s/.test(value[j])) j++;
    const word = value.slice(i, j);
    i = j;
    if (word.endsWith(",")) out.push(word.replace(/,+$/, ""));
    else {
      out.push(word);
      // The descriptors run to the next comma outside parentheses: the standard reads "1x(,x)" as one.
      let parens = false;
      while (i < value.length && (parens || value[i] !== ",")) {
        if (value[i] === "(") parens = true;
        else if (value[i] === ")") parens = false;
        i++;
      }
    }
  }
  return out;
}

/** The addresses in one page, each with where it stood: [{ value, where, nav }]. */
export function htmlAddresses(html) {
  const out = [];
  walk(pageTree(html), (node) => {
    const animation = /^(?:set|animate|animatemotion|animatetransform)$/i.test(node.tagName ?? "");
    for (const a of node.attrs ?? []) {
      const where = `<${node.tagName} ${a.name}>`;
      const value = a.value;
      if (a.name === "srcset" || a.name === "imagesrcset") {
        for (const v of srcsetAddresses(value)) out.push({ value: v, where });
      } else if (a.name === "srcdoc") {
        for (const inner of htmlAddresses(value)) out.push({ ...inner, where: `${where} ${inner.where}`, nav: false });
      } else if (a.name === "content") {
        if (/^\s*(?:https?:)?\/\//i.test(value)) out.push({ value, where: `<meta ${attr(node, "property") ?? attr(node, "name") ?? ""}>` });
      } else if (animation && ["to", "from", "values", "by"].includes(a.name)) {
        for (const v of textAddresses(value)) out.push({ value: v, where });
      } else if (ADDRESS_ATTRS.has(a.name)) {
        // A link the visitor follows, as against something the page loads by itself.
        out.push({ value, where, nav: node.tagName === "a" && a.name === "href", supporter: attr(node, "data-supporter") !== undefined });
      } else {
        for (const v of cssAddresses(value)) out.push({ value: v, where });
      }
    }
    const text = () => (node.childNodes ?? []).map((c) => c.value ?? "").join("");
    if (node.tagName === "script") for (const v of scriptAddresses(text())) out.push({ value: v, where: "<script>" });
    if (node.tagName === "style") for (const v of cssAddresses(text())) out.push({ value: v, where: "<style>" });
  });
  return out;
}

/**
 * What is wrong with one address, or null. `nav` addresses may go to the allowed places; anything a
 * page loads by itself must come from the site. `supporters` are the addresses of data/supporters.json.
 */
export function addressProblem({ value, where, nav, supporter }, supporters = new Set()) {
  const v = value.trim();
  if (v === "" || v.startsWith("#")) return null;
  if (/^mailto:hello@soundhood\.app$/i.test(v)) return null;
  // A picture written into the page itself (the CSP's img-src allows data:): nothing is fetched.
  if (/^<(?:img|source) (?:src|srcset)>$/.test(where) && /^data:image\/(?:gif|png|webp);base64,[a-z0-9+/=]+$/i.test(v)) return null;
  let url;
  try {
    url = new URL(v, `${OWN}/`);
  } catch {
    return `${where}: cannot read the address ${v}`;
  }
  if (url.origin === OWN) return null;
  if (url.protocol !== "https:") return `${where}: ${v.slice(0, 60)} is neither this site nor https`;
  // host, not hostname: a port makes it another place.
  if (nav && supporter && supporters.has(v)) return null;
  if (!ALLOWED_HOSTS.has(url.host)) return `${where}: ${v} points off the site`;
  if (!nav) return `${where}: ${v} would be loaded from another site`;
  return null;
}

/** The redirects of a Netlify _redirects file: [{ from, to, status, line }]. */
export const readRedirects = (text) =>
  text
    .split(/\r?\n/)
    .map((raw, i) => ({ words: raw.replace(/\s#.*$/, "").trim().split(/\s+/), line: i + 1 }))
    .filter(({ words }) => words[0] && !words[0].startsWith("#"))
    .map(({ words, line }) => {
      const to = words.slice(1).find((w) => /^(?:\/|https?:)/i.test(w));
      return { from: words[0], to, status: Number.parseInt(words.find((w, i) => i > 0 && /^\d{3}!?$/.test(w)) ?? "301", 10), line };
    });
