// The latest published release of the app, read from GitHub while the site is built.
//
// Two things to know (the app's .github/workflows/release.yml): the workflow only makes a draft, so
// GitHub answers 404 until the owner publishes it by hand; and it never builds the phone's APK, which
// the owner signs and uploads himself. So every file is optional: a platform without a file is not
// shown, and with no release at all the Download page says that the first one is coming.
//
// When GitHub does not answer (too many requests, an error, no network), the committed
// release.fallback.json is used and the build says so. `npm run release:fallback` refreshes it. A 404
// is an answer: there is no published release, so the page must not offer one it remembers.
import { existsSync, readFileSync } from "node:fs";
import fallback from "./release.fallback.json";
import { RELEASES, REPO } from "./site";

export const API = "https://api.github.com/repos/soundhood/soundhood/releases/latest";

export interface Asset {
  name: string;
  url: string;
  /** SHA-256 in hex, when the release says it. */
  sha256: string | null;
}
export interface Published {
  tag: string;
  /** The version without the v. */
  version: string;
  /** Day of publishing, as ISO text. */
  date: string;
  page: string;
  assets: Asset[];
}

interface ApiAsset {
  name: string;
  browser_download_url: string;
  digest?: string | null;
  state?: string;
}
interface ApiRelease {
  tag_name?: string;
  published_at?: string | null;
  html_url?: string;
  draft?: boolean;
  prerelease?: boolean;
  assets?: ApiAsset[];
}

/** A release as GitHub's API tells it, or null when it is none a visitor can use. */
export function readRelease(api: ApiRelease | null): Published | null {
  if (!api?.tag_name || api.draft || !api.published_at) return null;
  return {
    tag: api.tag_name,
    version: api.tag_name.replace(/^v/, ""),
    date: api.published_at,
    page: `${RELEASES}/tag/${encodeURIComponent(api.tag_name)}`,
    assets: (api.assets ?? [])
      .filter((a) => (a.state ?? "uploaded") === "uploaded" && a.browser_download_url.startsWith(`${REPO}/releases/download/`))
      .map((a) => ({
        name: a.name,
        url: a.browser_download_url,
        sha256: /^sha256:[0-9a-f]{64}$/.test(a.digest ?? "") ? a.digest!.slice(7) : null,
      })),
  };
}

async function fetchLatest(): Promise<ApiRelease | null> {
  // A preview or a test may bring its own answer instead of asking GitHub.
  const file = process.env.SOUNDHOOD_RELEASE_FILE;
  if (file) {
    if (!existsSync(file)) throw new Error(`SOUNDHOOD_RELEASE_FILE: no file ${file}`);
    console.warn(`release: read from ${file}, not from GitHub`);
    return JSON.parse(readFileSync(file, "utf8"));
  }
  try {
    const res = await fetch(API, {
      headers: { Accept: "application/vnd.github+json", "User-Agent": "soundhood.app build" },
      signal: AbortSignal.timeout(15000),
    });
    if (res.ok) return (await res.json()) as ApiRelease;
    if (res.status === 404) {
      console.warn("release: GitHub answered 404, there is no published release");
      return null;
    }
    const why = res.status === 403 || res.status === 429 ? "too many requests" : "an error";
    console.warn(`release: GitHub answered ${res.status} (${why}); using src/data/release.fallback.json`);
  } catch (e) {
    console.warn(`release: GitHub could not be reached (${(e as Error).message}); using src/data/release.fallback.json`);
  }
  return fallback.release as ApiRelease | null;
}

let asked: Promise<Published | null> | undefined;
/** The latest published release, or null. Asked once per build. */
export const latestRelease = () => (asked ??= fetchLatest().then(readRelease));

/** The SHA-256 list of a release, when its workflow publishes one: file name to hex. */
export function readChecksums(text: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of text.matchAll(/^([0-9a-f]{64})\s+\*?(.+?)\s*$/gim)) out.set(m[2], m[1].toLowerCase());
  return out;
}

export interface Downloads {
  windows?: Asset;
  android?: Asset;
  appimage?: Asset;
  deb?: Asset;
}
interface Rule {
  ending: RegExp;
  /** Names of the same ending that are something else: another processor, a test build, a tool. */
  not: RegExp;
  /** Taken first when several fit. */
  best?: RegExp;
}
const OTHER = /debug|unsigned|tools|blockmap/i;
const RULES: Record<keyof Downloads, Rule> = {
  windows: { ending: /^soundhood.*\.exe$/i, not: /arm64|aarch64|ia32|x86(?!_64)/i, best: /-setup\.exe$/i },
  // The build calls the phone's file app-universal-release.apk, and the owner may keep that name.
  android: { ending: /\.apk$/i, not: /armeabi|armv7|x86/i, best: /^soundhood|arm64|universal/i },
  appimage: { ending: /^soundhood.*\.AppImage$/i, not: /arm64|aarch64|armhf|i386/i },
  deb: { ending: /^soundhood.*\.deb$/i, not: /arm64|aarch64|armhf|i386/i },
};

/** The files of a release a visitor can install, by kind. Only what is really there. */
export function downloads(release: Published | null): Downloads {
  const out: Downloads = {};
  if (!release) return out;
  for (const kind of Object.keys(RULES) as (keyof Downloads)[]) {
    const { ending, not, best } = RULES[kind];
    const fit = release.assets.filter((a) => ending.test(a.name) && !not.test(a.name) && !OTHER.test(a.name));
    const hit = (best && fit.find((a) => best.test(a.name))) ?? fit[0];
    if (hit) out[kind] = hit;
  }
  const used = new Set(Object.values(out).map((a) => a.name));
  for (const a of release.assets) {
    if (/\.(?:exe|apk|AppImage|deb)$/i.test(a.name) && !used.has(a.name)) console.warn(`release: ${a.name} is not shown on the Download page`);
  }
  return out;
}

/** "3 December 2026" */
export const longDate = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(iso));
