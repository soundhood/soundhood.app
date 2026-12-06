// The colour rule, for the site's own file types: no raw colour outside the copied tokens.css.
// The app's lint knows hex colours; here also rgb(), hsl() and friends with numbers in them, every
// colour name, and the system colours.
//
// Allowed: var(--token), color-mix(in <space>, var(--token) ...), rgb(from <colour> r g b / a), which
// only reshape a token, and the keywords that are no colour of their own (none, currentColor,
// transparent, inherit). System colours are allowed inside forced-colors: active, where they belong.
import { findRawHex } from "./tokens.mjs";
import { lineLocator } from "./common.mjs";

export const RULE_RAW_COLOUR = "raw-colour";

const NAMES =
  "aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen".split(
    " ",
  );
const SYSTEM = "accentcolor accentcolortext activetext buttonborder buttonface buttontext canvas canvastext field fieldtext graytext highlight highlighttext linktext mark marktext selecteditem selecteditemtext visitedtext".split(" ");
const NAME_RE = new RegExp(`(?<![\\w-])(${NAMES.join("|")})(?![\\w-(])`, "i");
const SYSTEM_RE = new RegExp(`(?<![\\w-])(${SYSTEM.join("|")})(?![\\w-(])`, "i");
// color-mix( ends in mix(, so it never matches; color( itself does.
const FUNCTION_RE = /(?<![\w-])(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(\s*([^()]*(?:\([^()]*\)[^()]*)*)\)/gi;
const COLOUR_ATTRS = /\b(?:fill|stroke|stop-color|flood-color|lighting-color|color|bgcolor|values|from|to)\s*=\s*(?:["']([^"']*)["']|\{\s*["'`]([^"'`]*)["'`]\s*\}|([\w#%]+))/gi;

const blank = (text, re) => text.replace(re, (c) => c.replace(/[^\n]/g, " "));
/** Comments blanked, with the comment marks of the place: // only in scripts. */
function withoutComments(text, kind) {
  let out = blank(text, /\/\*[\s\S]*?\*\//g);
  if (kind === "markup") {
    out = blank(out, /<!--[\s\S]*?-->/g);
    const front = /^---\r?\n[\s\S]*?\r?\n---/.exec(out)?.[0] ?? "";
    return blank(front, /(?<![:\\"'`])\/\/[^\n]*/g) + out.slice(front.length);
  }
  if (kind === "script") return blank(out, /(?<![:\\"'`])\/\/[^\n]*/g);
  return out;
}

/** Raw colours in one file: [{ line, rule, message }]. `file` decides what kind of text it is. */
export function rawColours(text, { file = "x.css" } = {}) {
  const line = lineLocator(text);
  const kind = /\.(?:astro|html|svg)$/.test(file) ? "markup" : /\.(?:ts|js|mjs|json)$/.test(file) ? "script" : "css";
  const code = withoutComments(text, kind);
  const out = [];
  const add = (index, message) => out.push({ index, message });
  for (const h of findRawHex(code.replace(/%23/g, "  #"))) {
    if (/(?:href=|url\()["']?$/.test(code.slice(Math.max(0, h.index - 7), h.index))) continue; // points at an id
    add(h.index, `raw colour ${h.match}`);
  }
  for (const m of code.matchAll(FUNCTION_RE)) {
    const inside = m[2].trim();
    // rgb(from var(--line) r g b / 1): the channels of a token, at another strength.
    if (/^from\s+(?:var\(\s*--[\w-]+\s*\)|currentcolor)\s+[a-z]\s+[a-z]\s+[a-z](?:\s*\/\s*[\d.%]+)?$/i.test(inside)) continue;
    if (kind !== "css" && !/[\d]/.test(inside)) continue; // a function call in code, not a colour
    add(m.index, `raw colour ${m[0]}`);
  }
  if (kind === "css") {
    const forced = [...code.matchAll(/@media[^{]*forced-colors:\s*active[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g)].map((m) => [m.index, m.index + m[0].length]);
    const strings = blank(blank(code, /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g), /url\([^)]*\)/gi);
    for (const m of strings.matchAll(/(--[\w-]+|[\w-]+)\s*:\s*([^;{}]+)(?=[;}])/g)) {
      if (/^(?:--)?(?:animation|transition|grid|font|will-change)/.test(m[1])) continue;
      const value = m[2].replace(/var\([^)]*\)/g, (v) => " ".repeat(v.length));
      const at = m.index + m[0].length - m[2].length;
      const n = NAME_RE.exec(value);
      if (n) add(at + n.index, `colour name ${n[1]}`);
      const s = SYSTEM_RE.exec(value);
      if (s && !forced.some(([a, b]) => m.index >= a && m.index < b)) add(at + s.index, `system colour ${s[1]} outside forced-colors`);
    }
  }
  if (kind === "markup" || kind === "script") {
    for (const m of code.matchAll(COLOUR_ATTRS)) {
      const value = m[1] ?? m[2] ?? m[3];
      const n = NAME_RE.exec(value) ?? SYSTEM_RE.exec(value);
      if (n) add(m.index, `colour name ${n[1]}`);
    }
    for (const m of code.matchAll(/theme-color["'][^>]*content\s*=\s*["']([^"']+)["']/gi)) add(m.index, `theme-color ${m[1]}`);
  }
  if (kind === "markup") {
    for (const m of code.matchAll(/<[a-z][^>]*\sstyle\s*=/gi)) add(m.index, "a style attribute: the site's CSP blocks it, use a class");
    for (const m of code.matchAll(/\bstyle\s*=\s*\{|\sstyle:|define:vars|set:style/g)) add(m.index, "a style attribute: the site's CSP blocks it, use a class");
  }
  const seen = new Set();
  return out
    .sort((a, b) => a.index - b.index)
    .filter((f) => !seen.has(f.index) && seen.add(f.index))
    .map((f) => ({ line: line(f.index), rule: RULE_RAW_COLOUR, message: `${f.message}: use a token from src/design/tokens.css` }));
}

const TEXT_COLOURS = /^(?:var\(--(?:fg-0|fg-1|aqua|lilac|warn|danger|aqua-ink)\)|inherit|currentcolor)$/i;
/** The ink of a printed page: the darkest ground, measured on paper. Dark on the dark screen, so only in print. */
const PRINT_INK = /^var\(--bg-0\)$/i;
/** An @media block with one level of rules inside: its query list, and the block. */
const MEDIA_BLOCK = /@media\s+([^{};]*)\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/gi;
/** A query list of print queries only: a comma is an "or", so one other query brings the block to the screen. */
const printOnly = (list) => list.split(",").every((query) => /^\s*(?:only\s+)?print\b/i.test(query));

/** Text colours the contrast lint has not measured, and tokens set again, in one stylesheet. */
export function unmeasured(css) {
  const line = lineLocator(css);
  const code = blank(withoutComments(css, "css"), /@supports[^{]*/g);
  // Strings blanked first: "@media print" or a brace inside content: "..." is no block.
  const scan = blank(code, /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g);
  const print = [...scan.matchAll(MEDIA_BLOCK)].filter((m) => printOnly(m[1])).map((m) => [m.index, m.index + m[0].length]);
  const out = [];
  for (const m of code.matchAll(/(?<![\w-])color\s*:\s*([^;}]+)/g)) {
    const value = m[1].trim().replace(/\s*!important$/i, "");
    if (TEXT_COLOURS.test(value)) continue;
    if (PRINT_INK.test(value) && print.some(([a, b]) => m.index >= a && m.index < b)) continue;
    out.push({ line: line(m.index), rule: "text-colour", message: `${m[1].trim()} is not a measured text colour` });
  }
  for (const m of code.matchAll(/(--(?:bg-\d|fg-\d|fg-disabled|line(?:-strong)?|aqua(?:-ink|-dim)?|purple|lilac(?:-dim)?|warn|danger(?:-dim)?|ok|scrollbar))\s*:/g)) {
    out.push({ line: line(m.index), rule: "token-again", message: `${m[1]} is set again outside tokens.css` });
  }
  return out;
}
