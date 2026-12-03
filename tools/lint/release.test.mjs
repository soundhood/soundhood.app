import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderChangelog } from "../../src/data/changelog.ts";
import { readSupporters, sinceMonth } from "../../src/data/supporters.ts";
import { downloads, longDate, readChecksums, readRelease } from "../../src/data/release.ts";

const sample = JSON.parse(readFileSync(new URL("../fixtures/release-sample.json", import.meta.url), "utf8"));
const only = (...names) => ({ ...sample, assets: sample.assets.filter((a) => names.some((n) => a.name.endsWith(n))) });

describe("the changelog", () => {
  const md = [
    "# Changelog", "", "Intro", "", "## [Unreleased]", "", "## [0.3.10]", "", "### Added", "",
    "- A [file](docs/DEV.md), a [site](https://example.com/x), <b onclick='x()'>raw</b>, ![p](https://example.com/p.png), [bad](javascript:alert(1)).",
    "", "## [0.2.1] - 2026-11-06", "", "- Old", "",
  ].join(String.fromCharCode(10));
  const html = renderChangelog(md, "v0.3.10", new Set(["v0.3.10"]));
  it("leaves the title, the intro and an empty Unreleased out", () => {
    expect(html).not.toMatch(/Intro|Unreleased|<h1/);
    expect(html.startsWith('<h2 class="h2" id="v0.3.10">')).toBe(true);
  });
  it("leaves entries under Unreleased out too, with or without brackets", () => {
    for (const head of ["## [Unreleased]", "## Unreleased"]) {
      const out = renderChangelog([head, "", "### Added", "", "- Not yet", "", "## [1.0.0]", "", "- Yes", ""].join(String.fromCharCode(10)), "v1.0.0", new Set());
      expect(out).not.toMatch(/Unreleased|Not yet/);
      expect(out).toContain("Yes");
    }
  });
  it("links a version only when its release is published", () => {
    expect(html).toContain('<a class="tap" href="https://github.com/soundhood/soundhood/releases/tag/v0.3.10">0.3.10</a>');
    expect(html).toContain('id="v0.2.1">0.2.1 - 2026-11-06</h2>');
  });
  it("keeps links in the repository, and nothing that loads, runs or leads elsewhere", () => {
    expect(html).toContain("https://github.com/soundhood/soundhood/blob/v0.3.10/docs/DEV.md");
    expect(html).not.toMatch(/example.com|javascript:|<img|<b /);
  });
});

describe("the supporters", () => {
  it("come newest first", () => {
    const rows = [{ name: "A", since: "2026-11" }, { name: "B", since: "2026-12-03", url: "https://b.example" }];
    expect(readSupporters(rows).map((s) => s.name)).toEqual(["B", "A"]);
  });
  it("refuses a mistake in plain words", () => {
    const bad = [{ since: "2026-12" }, { name: "A", since: "yesterday" }, { name: "A", since: "2026-13" }, { name: "A", since: "2026-12", url: "http://a.example" }, { name: "A", since: "2026-12", url: "javascript:x" }];
    for (const row of bad) expect(() => readSupporters([row])).toThrow(/supporters.json, entry 1/);
  });
  it("says the month", () => expect(sinceMonth("2026-12-03")).toBe("December 2026"));
});

describe("the release on the Download page", () => {
  it("finds each kind of file", () => {
    const d = downloads(readRelease(sample));
    expect(d.windows.name).toBe("Soundhood_0.0.0_x64-setup.exe");
    expect(d.android.name).toBe("soundhood-0.0.0-arm64.apk");
    expect(d.appimage.name).toMatch(/AppImage$/);
    expect(d.deb.name).toMatch(/deb$/);
    expect(d.windows.sha256).toMatch(/^0{64}$/);
    expect(d.deb.sha256).toBeNull();
  });
  it("shows only what is there", () => {
    expect(Object.keys(downloads(readRelease(only(".exe"))))).toEqual(["windows"]);
    expect(Object.keys(downloads(readRelease({ ...sample, assets: [] })))).toEqual([]);
  });
  it("takes no draft, no half uploaded file, and no file from elsewhere", () => {
    expect(readRelease({ ...sample, draft: true })).toBeNull();
    expect(readRelease({ ...sample, published_at: null })).toBeNull();
    expect(readRelease(null)).toBeNull();
    const a = { ...sample.assets[0], state: "new" };
    const b = { ...sample.assets[3], browser_download_url: "https://example.com/soundhood.apk" };
    expect(downloads(readRelease({ ...sample, assets: [a, b] }))).toEqual({});
  });
  it("does not take signature or checksum files for the app", () => {
    const named = (name) => ({ ...sample.assets[0], name });
    expect(downloads(readRelease({ ...sample, assets: [named("Soundhood_1.exe.sig"), named("soundhood-tools.txt"), named("other.exe")] }))).toEqual({});
  });
  it("takes the phone file under the name the build gives it, and the right one of several", () => {
    const of = (...names) => downloads(readRelease({ ...sample, assets: names.map((name) => ({ ...sample.assets[0], name })) }));
    expect(of("app-universal-release.apk").android.name).toBe("app-universal-release.apk");
    expect(of("soundhood-unsigned.apk", "soundhood-armeabi-v7a.apk", "soundhood-0.3.10.apk").android.name).toBe("soundhood-0.3.10.apk");
    expect(of("Soundhood_1_arm64-setup.exe", "soundhood-tools.exe", "Soundhood_1_x64-setup.exe").windows.name).toBe("Soundhood_1_x64-setup.exe");
    expect(of("Soundhood_1_aarch64.AppImage", "Soundhood_1_amd64.AppImage").appimage.name).toBe("Soundhood_1_amd64.AppImage");
  });
  it("reads a checksum list and a date", () => {
    const hex = "ab".repeat(32);
    expect(readChecksums(`${hex}  Soundhood_1.exe\n${hex} *b.deb\nnot a line`).get("Soundhood_1.exe")).toBe(hex);
    expect(longDate("2026-01-01T23:30:00Z")).toBe("1 January 2026");
  });
});
