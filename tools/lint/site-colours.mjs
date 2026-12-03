// The colour rule, for the site's own file types: no raw colour outside the copied tokens.css.
// The app's lint knows hex colours; here also rgb(), hsl() and friends with numbers in them, and
// colour names, because SVG and CSS on this site could use any of them.
//
// Allowed: var(--token), color-mix(in <space>, var(--token) ...), rgb(from <colour> r g b / a), which
// only reshape a token, and the keywords that are no colour of their own (none, currentColor,
// transparent, inherit).
import { blankComments, findRawHex } from "./tokens.mjs";
import { lineLocator } from "./common.mjs";

export const RULE_RAW_COLOUR = "raw-colour";

const FUNCTION_RE = /(?<![\w-])(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(\s*(?!from\b)[^)]*\)/gi;
const NAMES =
  "white|black|red|green|blue|yellow|orange|purple|pink|gray|grey|silver|gold|cyan|magenta|aqua|teal|navy|lime|maroon|olive|fuchsia|violet|indigo|brown|crimson|coral|salmon|tomato|turquoise|lavender|plum|orchid|khaki|ivory|beige|snow";
// A colour name as a CSS value (`color: white`, `#x 0 white`) or as an SVG attribute (`fill="white"`).
const VALUE_RE = new RegExp(`(?:^|[;{\\s])(?:color|background|background-color|border(?:-[a-z]+)*|outline(?:-color)?|box-shadow|text-shadow|fill|stroke|stop-color|caret-color|accent-color|-?-?[a-z-]*(?:colou?r|shadow|glow)[a-z-]*)\\s*:\\s*[^;}]*?(?<![\\w-])(${NAMES})(?![\\w-(])`, "gi");
const ATTR_RE = new RegExp(`\\b(?:fill|stroke|stop-color|color|bgcolor)=["'](${NAMES})["']`, "gi");
const STYLE_ATTR_RE = /<[^>]*\sstyle\s*=/gi;

/** Raw colours in one file: [{ line, rule, message }]. `markup` also refuses style attributes. */
export function rawColours(text, { markup = false } = {}) {
  const line = lineLocator(text);
  const code = blankComments(text);
  const out = [];
  for (const h of findRawHex(code)) {
    // href="#add" and url("#dg1") point at an id.
    if (/(?:href=|url\()["']?$/.test(code.slice(Math.max(0, h.index - 7), h.index))) continue;
    out.push({ index: h.index, message: `raw colour ${h.match}` });
  }
  for (const m of code.matchAll(FUNCTION_RE)) {
    // color-mix( ends in mix(, so it never matches; color( itself would.
    out.push({ index: m.index, message: `raw colour ${m[0]}` });
  }
  for (const m of code.matchAll(VALUE_RE)) out.push({ index: m.index, message: `colour name ${m[1]}` });
  for (const m of code.matchAll(ATTR_RE)) out.push({ index: m.index, message: `colour name ${m[1]}` });
  if (markup) {
    for (const m of code.matchAll(STYLE_ATTR_RE)) {
      out.push({ index: m.index, message: "a style attribute: the site's CSP blocks it, use a class" });
    }
  }
  return out
    .sort((a, b) => a.index - b.index)
    .map((f) => ({ line: line(f.index), rule: RULE_RAW_COLOUR, message: `${f.message}: use a token from src/design/tokens.css` }));
}
