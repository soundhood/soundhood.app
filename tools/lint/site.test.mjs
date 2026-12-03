import { describe, expect, it } from "vitest";
import { BANNED, copyProblems, youtubeCount } from "./copy.mjs";
import { addressProblem, cssAddresses, htmlAddresses, scriptAddresses } from "./links.mjs";
import { rawColours } from "./site-colours.mjs";
import { pageTree, textOf } from "./pages.mjs";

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
});

describe("raw colours", () => {
  const n = (css, o) => rawColours(css, o).length;
  it("finds hex, functions with numbers, names and style attributes", () => {
    expect(n("a{color:#fff}")).toBe(1);
    expect(n("a{color:rgba(1,2,3,.5)}")).toBe(1);
    expect(n("a{background:oklch(0.5 0.1 20)}")).toBe(1);
    expect(n("a{color:white}")).toBe(1);
    expect(n("a{box-shadow:0 0 2px black}")).toBe(1);
    expect(n('<svg fill="white">')).toBe(1);
    expect(n('<p style="margin:0">', { markup: true })).toBe(1);
  });
  it("allows tokens and what only reshapes them", () => {
    expect(n("a{color:var(--fg-0);background:color-mix(in srgb, var(--aqua) 20%, transparent);fill:none;stroke:currentColor}")).toBe(0);
    expect(n("a{color:rgb(from var(--line) r g b)}")).toBe(0);
    expect(n('/* #fff */ a{stroke:url("#dg1")} <a href="#add">')).toBe(0);
  });
});
