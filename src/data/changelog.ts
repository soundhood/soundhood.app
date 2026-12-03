// The app's CHANGELOG.md at the latest published release, read from GitHub while the site is built.
// With no release there is none to show, and the page says so.
import { Marked } from "marked";
import { existsSync, readFileSync } from "node:fs";
import { REPO } from "./site";
import { ALLOWED_HOSTS } from "../../tools/lint/links.mjs";

const API = "https://api.github.com/repos/soundhood/soundhood";
const HEADERS = { "User-Agent": "soundhood.app build", "X-GitHub-Api-Version": "2022-11-28" };

const get = (path: string, accept: string) => fetch(`${API}${path}`, { headers: { ...HEADERS, Accept: accept }, signal: AbortSignal.timeout(15000) });

/** The changelog's text at `tag`, or null when it cannot be read. */
export async function readChangelog(tag: string): Promise<string | null> {
  // A preview or a test may bring its own file instead of asking GitHub.
  const file = process.env.SOUNDHOOD_CHANGELOG_FILE;
  if (file) {
    if (!existsSync(file)) throw new Error(`SOUNDHOOD_CHANGELOG_FILE: no file ${file}`);
    console.warn(`changelog: read from ${file}, not from GitHub`);
    return readFileSync(file, "utf8");
  }
  try {
    const res = await get(`/contents/CHANGELOG.md?ref=${encodeURIComponent(tag)}`, "application/vnd.github.raw+json");
    if (res.ok) return await res.text();
    console.warn(`changelog: GitHub answered ${res.status} for ${tag}`);
  } catch (e) {
    console.warn(`changelog: GitHub could not be reached (${(e as Error).message})`);
  }
  return null;
}

/** The tags that have a published release: only those versions get a link. */
export async function publishedTags(latest: string): Promise<Set<string>> {
  const tags = new Set([latest]);
  if (process.env.SOUNDHOOD_CHANGELOG_FILE) return tags;
  try {
    const res = await get("/releases?per_page=100", "application/vnd.github+json");
    if (!res.ok) console.warn(`changelog: GitHub answered ${res.status} for the list of releases; only the latest version gets its link`);
    else for (const r of (await res.json()) as { tag_name: string; draft: boolean }[]) if (!r.draft) tags.add(r.tag_name);
  } catch (e) {
    console.warn(`changelog: the list of releases could not be read (${(e as Error).message}); only the latest version gets its link`);
  }
  return tags;
}

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** One version of the changelog. */
export interface Version {
  /** "0.3.10", or the heading as it stands when it names no version. */
  name: string;
  /** What stands behind the version in its heading: a date, or a few words. */
  note: string;
  /** For addresses: "v0.3.10". */
  id: string;
  /** Its release on GitHub, when there is one. */
  link?: string;
  html: string;
}

/**
 * The changelog as a list of versions, the newest first, as it is written. Its own title is left out
 * (the page has one), and so are what comes before the first version and what is under Unreleased:
 * that is in no release yet. Raw HTML is shown as text; a link inside the app's repository points
 * there, a link to a place the site does not send people to becomes plain text.
 */
export function readVersions(markdown: string, tag: string, tags: Set<string>): Version[] {
  const md = new Marked({
    renderer: {
      html: ({ text }) => escape(text),
      image: ({ text }) => escape(text),
      heading({ tokens, depth }) {
        // Under a version's own heading (h2 on the page) comes h3.
        return `<h${Math.max(3, depth)}>${this.parser.parseInline(tokens)}</h${Math.max(3, depth)}>\n`;
      },
      link({ href, tokens }) {
        const inner = this.parser.parseInline(tokens);
        let url: URL;
        try {
          url = new URL(href, `${REPO}/blob/${tag}/`);
        } catch {
          return inner;
        }
        const ok = url.protocol === "https:" && ALLOWED_HOSTS.has(url.host);
        return ok ? `<a href="${escape(url.href)}">${inner}</a>` : inner;
      },
    },
  });
  const out: Version[] = [];
  for (const part of markdown.replace(/\r\n/g, "\n").split(/^(?=## )/m)) {
    const head = /^## +(.+)\n?/.exec(part);
    if (!head) continue;
    const title = head[1].trim();
    const body = part.slice(head[0].length).trim();
    if (/^\[?Unreleased\]?/i.test(title)) {
      if (/^\s*[-*]/m.test(body)) console.warn("changelog: entries under Unreleased are left out");
      continue;
    }
    const version = /^\[?(\d+\.\d+\.\d+)\]?/.exec(title);
    const name = version?.[1] ?? title;
    const note = version ? title.slice(version[0].length).replace(/^[\s:-]+/, "") : "";
    const id = version ? `v${name}` : `part-${out.length + 1}`;
    out.push({ name, note, id, link: tags.has(id) ? `${REPO}/releases/tag/${id}` : undefined, html: md.parse(body, { async: false }) });
  }
  return out;
}

/** The list in groups of `size`: what is shown at first, and what each "Show more" adds. */
export function inBatches<T>(list: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}
