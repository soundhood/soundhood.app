import { describe, expect, it } from "vitest";
import { RULE_SECRET, isSecretFileName, scanText } from "./hygiene.mjs";
import { BANNED, copyProblems, youtubeCount } from "./copy.mjs";
import { readFileSync } from "node:fs";
import sharp from "sharp";
import { addressProblem, cssAddresses, htmlAddresses, readRedirects, scriptAddresses, srcsetAddresses } from "./links.mjs";
import { DESKTOP_QUERY, NOTHING, OUTSIDE } from "../../src/data/screens.ts";
import { rawColours, unmeasured } from "./site-colours.mjs";
import { cssContent, pageTree, textOf } from "./pages.mjs";

describe("banned words", () => {
  const hit = (text) => BANNED.filter(([, re]) => re.test(text)).map(([name]) => name);
  it("finds each one in any case", () => {
    for (const w of ["Free Music", "RIP", "ripper", "Downloader", "download YouTube", "grab", "Grey Area", "gray area", "vip", "tier", "Perk", "Unlocks"]) {
      expect(hit(`a ${w} b`).length, w).toBeGreaterThan(0);
    }
  });
  it("leaves words that only contain one alone", () => {
    expect(hit("script description Stripe strips trip sturdier earlier prettier properties lock screen clock")).toEqual([]);
  });
});

describe("the words on a page", () => {
  it("allows planned only beside Android Auto and the Apple side", () => {
    expect(copyProblems("Android Auto planned")).toEqual([]);
    expect(copyProblems("Mac and iPhone: planned.")).toEqual([]);
    expect(copyProblems("Gapless playback is planned.")).toHaveLength(1);
  });
  it("wants the switch beside a lookup", () => {
    expect(copyProblems("Finds lyrics from LRCLIB.")).toHaveLength(1);
    expect(copyProblems("Finds lyrics from LRCLIB, only once you switch lookups on.")).toEqual([]);
  });
  it("finds exclamation marks, adjectives, promises and dashes", () => {
    expect(copyProblems("Hello!")).toHaveLength(1);
    expect(copyProblems("A powerful player")).toHaveLength(1);
    expect(copyProblems("Coming soon")).toHaveLength(1);
    expect(copyProblems("one \u2014 two")).toHaveLength(1);
  });
  it("finds a sync claim", () => {
    expect(copyProblems("Sync your library everywhere, it syncs both ways")).not.toEqual([]);
  });
  it("keeps open source and MIT out without a licence", () => {
    expect(copyProblems("Open source, MIT", { licence: false })).toHaveLength(1);
    expect(copyProblems("Open source, MIT", { licence: true })).toEqual([]);
  });
  it("counts YouTube", () => expect(youtubeCount("YouTube, youtube")).toBe(2));
  it("reads alt texts and labels, not scripts", () => {
    const t = textOf(pageTree('<p>One</p><img alt="Two"><a aria-label="Three">x</a><script>Four</script>'));
    expect(t).toContain("One");
    expect(t).toContain("Two");
    expect(t).toContain("Three");
    expect(t).not.toContain("Four");
  });
});

describe("text colours", () => {
  it("allows the measured ones only, and no token set again", () => {
    expect(unmeasured("p{color:var(--fg-1)}a{color:inherit}")).toEqual([]);
    for (const css of ["p{color:var(--fg-2)}", "p{color:var(--purple)}", "p{color:color-mix(in srgb, var(--fg-0) 20%, transparent)}", ":root{--fg-1: var(--fg-2)}"]) expect(unmeasured(css), css).toHaveLength(1);
    // The ink of a printed page is measured on paper, so it is a text colour only in print.
    expect(unmeasured("@media print{*{color:var(--bg-0) !important}.a{color:var(--fg-1)}}")).toEqual([]);
    expect(unmeasured("@media only print and (min-width: 1px){p{color:var(--bg-0)}}")).toEqual([]);
    expect(unmeasured("@media print, print and (min-width: 1px){p{color:var(--bg-0)}}")).toEqual([]);
    expect(unmeasured('@media print{a::after{content:"{" attr(href) "}"}p{color:var(--bg-0)}}')).toEqual([]);
    for (const css of [
      "p{color:var(--bg-0)}",
      "@media not print{p{color:var(--bg-0)}}",
      "@media screen{p{color:var(--bg-0)}}",
      "@media print{p{color:var(--bg-1)}}",
      "@media print{p{}}p{color:var(--bg-0)}",
      // A list with any other query reaches the screen too.
      "@media print, screen{p{color:var(--bg-0)}}",
      "@media print, (min-width: 0){p{color:var(--bg-0)}}",
      "@media only print, screen and (max-width: 720px){p{color:var(--bg-0)}}",
      // Words in a string are no block.
      'a::after{content:"@media print"} p{color:var(--bg-0)}',
    ])
      expect(unmeasured(css), css).toHaveLength(1);
  });
});

describe("what hides from a check", () => {
  const all = (html) => copyProblems(textOf(pageTree(html)));
  it("finds words behind special spaces, soft hyphens, tags and letter codes", () => {
    for (const h of ["<p>free&nbsp;music</p>", "<p>Gr&shy;ab a song</p>", "<p>free<br>music</p>", "<p>free-music</p>", "<p>grabbers</p>", '<p title="gr&#97;b">x</p>']) expect(all(h), h).not.toEqual([]);
  });
  it("reads titles, placeholders and noscript", () => {
    for (const h of ['<p title="Coming soon">x</p>', '<input placeholder="Coming soon">', "<noscript><p>Coming soon</p></noscript>"]) expect(all(h), h).not.toEqual([]);
  });
  it("finds plain sync claims and a planned machine", () => {
    for (const h of ["Soundhood syncs your music with Proton Drive.", "Synchronises your phone and your PC.", "Gapless playback is planned on every machine.", "Download any YouTube video."]) expect(all(`<p>${h}</p>`), h).not.toEqual([]);
  });
  it("reads what CSS puts on the page", () => expect(cssContent('a::before{content:"b \\2014  c"}')[0]).toContain(String.fromCodePoint(0x2014)));
  it("sees a picture in noscript, srcdoc, image-set and an animation", () => {
    const bad = (h) => htmlAddresses(h).some((a) => addressProblem(a));
    for (const h of ['<noscript><img src="https://evil.example/x.gif"></noscript>', "<iframe srcdoc=\"<img src='https://evil.example/x'>\"></iframe>", '<svg><set attributeName="href" to="https://evil.example/x"/></svg>', '<meta property="og:image" content=" HTTPS://evil.example/og.png">']) expect(bad(h), h).toBe(true);
    expect(cssAddresses('a{background:image-set("https://evil.example/x.png" 1x)}')).toContain("https://evil.example/x.png");
    expect(addressProblem({ value: "https://github.com:8443/", where: "", nav: true })).not.toBeNull();
  });
  it("reads redirects", () => {
    expect(readRedirects("# a\n/a /b 301\n/s/* https://evil.example/:splat 200!")).toEqual([
      { from: "/a", to: "/b", status: 301, line: 2 },
      { from: "/s/*", to: "https://evil.example/:splat", status: 200, line: 3 },
    ]);
  });
});

describe("secrets", () => {
  it("finds keys and tokens, and files that hold them", () => {
    const rules = (s) => scanText(s).map((f) => f.rule);
    expect(rules(["-----BEGIN PRIVATE", "KEY-----"].join(" "))).toContain(RULE_SECRET);
    expect(rules("gh" + "p_" + "a1".repeat(18))).toContain(RULE_SECRET);
    for (const f of ["a/z.pem", "id_rsa", "x.pfx", ".envrc"]) expect(isSecretFileName(f), f).toBe(true);
    expect(isSecretFileName("src/data/tokens.ts")).toBe(false);
  });
  it("finds long dashes written as codes", () => {
    for (const s of ["&" + "#8211 x", "&" + "#150;", "&" + "#x97;"]) expect(scanText("a " + s).length, s).toBeGreaterThan(0);
    expect(scanText("&#15000; &#1501;")).toEqual([]);
  });
});

describe("addresses", () => {
  it("finds them in pages, styles and scripts", () => {
    expect(htmlAddresses('<img src="a.png" srcset="b.webp 1x, c.webp 2x"><a href="/x"></a>').map((a) => a.value)).toEqual(["a.png", "b.webp", "c.webp", "/x"]);
    expect(cssAddresses('a{background:url("x.png")} @import "y.css";')).toEqual(["x.png", "y.css"]);
    expect(scriptAddresses('fetch("https://a.b/c")')).toContain("https://a.b/c");
  });
  it("allows the site, its mailbox and links to the three places", () => {
    for (const value of ["/x", "#a", "x.png", "https://soundhood.app/og.png", "mailto:hello@soundhood.app"]) expect(addressProblem({ value, where: "" })).toBeNull();
    for (const value of ["https://github.com/a", "https://ko-fi.com/a", "https://proton.me/drive"]) expect(addressProblem({ value, where: "", nav: true })).toBeNull();
  });
  it("refuses anything else, and anything loaded from elsewhere", () => {
    for (const value of ["https://fonts.googleapis.com/x", "//cdn.example.com/x", "http://github.com/a", "javascript:alert(1)", "https://github.com.evil.example/a", "https://api.github.com/x", "mailto:someone@example.com"]) {
      expect(addressProblem({ value, where: "", nav: true }), value).not.toBeNull();
    }
    expect(addressProblem({ value: "https://github.com/a.png", where: "<img src>" })).not.toBeNull();
  });
  it("reads a srcset as a browser does, commas inside an address included", () => {
    expect(srcsetAddresses("a.webp 390w,b.webp 240w")).toEqual(["a.webp", "b.webp"]);
    expect(srcsetAddresses("a.webp, b.webp 2x")).toEqual(["a.webp", "b.webp"]);
    expect(srcsetAddresses(`${NOTHING}, /x.webp 2x`)).toEqual([NOTHING, "/x.webp"]);
    // A comma inside a descriptor's parentheses does not end it: the address after it is still found.
    expect(srcsetAddresses("/a.png 1x(,x),https://evil.example/x.png")).toEqual(["/a.png", "https://evil.example/x.png"]);
    expect(htmlAddresses('<img srcset="/a.png 1x(,x),https://evil.example/x.png">').filter((a) => addressProblem(a))).toHaveLength(1);
  });
  it("allows a picture written into the page only where a picture is shown", () => {
    expect(htmlAddresses(`<picture><source media="(x)" srcset="${NOTHING}"><img src="/a.png"></picture>`).filter((a) => addressProblem(a))).toEqual([]);
    expect(addressProblem({ value: NOTHING, where: "<a href>", nav: true })).not.toBeNull();
    expect(addressProblem({ value: NOTHING, where: "<script src>" })).not.toBeNull();
    expect(addressProblem({ value: "data:text/html;base64,PHA+", where: "<img src>" })).not.toBeNull();
    expect(addressProblem({ value: "data:image/svg+xml;base64,PHN2Zz4=", where: "<img src>" })).not.toBeNull();
  });
});

describe("the three kinds of screen", () => {
  const css = readFileSync(new URL("../../src/styles/site.css", import.meta.url), "utf8");
  const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  it("are the same queries in screens.ts and site.css", () => {
    for (const [name, query] of Object.entries(OUTSIDE)) {
      expect(new RegExp(`@media ${escape(query)} \\{\\s*\\.only-${name} \\{\\s*display: none;`).test(css), name).toBe(true);
    }
    expect(new RegExp(`@media ${escape(DESKTOP_QUERY)} \\{\\s*\\.proof \\{`).test(css), "the hero's desktop rule").toBe(true);
  });
  // A small reader of the queries screens.ts writes: lists of "(feature)" joined by "and", maybe
  // after "not all and".
  const feature = (f, width, hover) => {
    const [, key, value] = f.match(/^\((min-width|max-width|hover): ([\w.]+?)(?:px)?\)$/);
    return key === "min-width" ? width >= +value : key === "max-width" ? width <= +value : (value === "hover") === hover;
  };
  const query = (q, width, hover) => {
    const not = q.startsWith("not all and ");
    const yes = (not ? q.slice("not all and ".length) : q).split(" and ").every((f) => feature(f, width, hover));
    return not ? !yes : yes;
  };
  const list = (l, width, hover) => l.split(", ").some((q) => query(q, width, hover));
  it("put every screen inside exactly one kind, at fractional widths too", () => {
    for (const width of [320, 720, 720.5, 721, 920, 1000, 1023, 1023.5, 1024, 1440, 2560]) {
      for (const hover of [true, false]) {
        const inside = Object.entries(OUTSIDE).filter(([, outside]) => !list(outside, width, hover)).map(([name]) => name);
        expect(inside, `${width} px, hover ${hover}`).toHaveLength(1);
        expect(inside[0] === "desktop", `${width} px, hover ${hover}`).toBe(list(DESKTOP_QUERY, width, hover));
      }
    }
    expect(Object.entries(OUTSIDE).filter(([, o]) => !list(o, 1180, false)).map(([n]) => n), "a tablet held sideways").toEqual(["tablet"]);
  });
  it("hide a picture with a picture that is really one", async () => {
    const meta = await sharp(Buffer.from(NOTHING.split(",")[1], "base64")).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(["gif", 1, 1]);
  });
});

describe("raw colours", () => {
  const n = (text, file = "x.css") => rawColours(text, { file }).length;
  it("finds hex, functions with numbers, names and style attributes", () => {
    expect(n("a{color:#fff}")).toBeGreaterThan(0);
    expect(n("a{color:rgba(1,2,3,.5)}")).toBeGreaterThan(0);
    expect(n("a{background:oklch(0.5 0.1 20)}")).toBeGreaterThan(0);
    expect(n("a{color:white}")).toBeGreaterThan(0);
    expect(n("a{box-shadow:0 0 2px black}")).toBeGreaterThan(0);
    expect(n('<svg fill="white">', "x.astro")).toBeGreaterThan(0);
    expect(n('<p style="margin:0">', "x.astro")).toBeGreaterThan(0);
    expect(n("<p style={x}>", "x.astro")).toBeGreaterThan(0);
    for (const c of ["hotpink", "rebeccapurple", "CanvasText"]) expect(n(`a{background-image:linear-gradient(${c}, var(--bg-0))}`), c).toBeGreaterThan(0);
    for (const p of ["filter:drop-shadow(0 0 2px white)", "text-decoration:underline red", "--paper:white", "color:rgb(from var(--line) 255 0 0)", "color:color(srgb 1 0 0)"]) expect(n(`a{${p}}`), p).toBeGreaterThan(0);
    expect(n('a::before{content:"//";color:#ff0000}')).toBeGreaterThan(0);
    expect(n("<p>One // two</p><path fill='#ff0000'/>", "x.astro")).toBeGreaterThan(0);
    expect(n('{"c": "#ff0000"}', "x.json")).toBeGreaterThan(0);
    expect(n("a{background:url(\"data:image/svg+xml,<svg fill='%23ff0000'>\")}")).toBeGreaterThan(0);
  });
  it("allows tokens and what only reshapes them", () => {
    expect(n("a{color:var(--fg-0);background:color-mix(in srgb, var(--aqua) 20%, transparent);fill:none;stroke:currentColor}")).toBe(0);
    expect(n("a{color:rgb(from var(--line) r g b)}")).toBe(0);
    expect(n('/* #fff */ a{stroke:url("#dg1")}')).toBe(0);
    expect(n('<a href="#add">', "x.astro")).toBe(0);
    expect(n("@media (forced-colors: active){.icon{stroke:CanvasText}}")).toBe(0);
    expect(n("a{transition:color 1s;animation:snow 2s}")).toBe(0);
  });
});
