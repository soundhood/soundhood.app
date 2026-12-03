// The people on the Supporters page, newest first. They are added by hand, only when they ask.
import list from "./supporters.json";

export interface Supporter {
  name: string;
  /** Their own page, https only. */
  url?: string;
  /** The day, as 2026-12-03, or the month, as 2026-12. */
  since: string;
}

/** Checks the list and sorts it, newest first. Throws with a plain message on a mistake. */
export function readSupporters(rows: unknown): Supporter[] {
  if (!Array.isArray(rows)) throw new Error("supporters.json: a list is expected");
  const out = rows.map((r, i) => {
    const where = `supporters.json, entry ${i + 1}`;
    if (typeof r?.name !== "string" || !r.name.trim()) throw new Error(`${where}: no name`);
    if (typeof r.since !== "string" || !/^\d{4}-(?:0[1-9]|1[0-2])(?:-\d{2})?$/.test(r.since)) throw new Error(`${where}: since must look like 2026-12-03 or 2026-12`);
    if (r.url !== undefined && (typeof r.url !== "string" || !URL.canParse(r.url) || new URL(r.url).protocol !== "https:")) throw new Error(`${where}: url must be an https address`);
    return { name: r.name.trim(), url: r.url, since: r.since } as Supporter;
  });
  return out.sort((a, b) => (a.since < b.since ? 1 : a.since > b.since ? -1 : 0));
}

export const supporters = readSupporters(list);

/** "December 2026" */
export const sinceMonth = (since: string) =>
  new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${since.slice(0, 7)}-01T00:00:00Z`));
