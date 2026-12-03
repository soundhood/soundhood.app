import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { downloads, longDate, readChecksums, readRelease } from "../../src/data/release.ts";

const sample = JSON.parse(readFileSync(new URL("../fixtures/release-sample.json", import.meta.url), "utf8"));
const only = (...names) => ({ ...sample, assets: sample.assets.filter((a) => names.some((n) => a.name.endsWith(n))) });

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
