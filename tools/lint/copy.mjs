// The rules for the words on the pages. Pure functions over text, so each rule is unit-tested.

/** Never anywhere on the site, in any case. Short words count as whole words, with their endings:
 *  "rip" must not catch "script" or "description". */
export const BANNED = [
  ["free music", /free music/i],
  ["rip", /\b(?:rip|rips|ripped|ripping)\b/i],
  ["ripper", /rippers?\b/i],
  ["downloader", /downloader/i],
  ["download YouTube", /download(?:s|ed|ing)?\s+(?:from\s+)?youtube/i],
  ["grab", /\bgrab(?:s|bed|bing|ber)?\b/i],
  ["grey area", /grey area/i],
  ["gray area", /gray area/i],
  ["VIP", /\bvips?\b/i],
  ["tier", /\btier(?:s|ed)?\b/i],
  ["perk", /\bperks?\b/i],
  ["unlock", /unlock/i],
];

/** Tone and honesty: not marketing, no promises. */
export const TONE = [
  ["an exclamation mark", /!/],
  ["a marketing adjective", /\b(?:seamless(?:ly)?|blazing(?:ly)?|powerful(?:ly)?|beautiful(?:ly)?|stunning|amazing|effortless(?:ly)?|revolutionary|next-gen|cutting-edge|world-class|lightning-fast|magical)\b/i],
  ["a promise ('coming soon', 'in the works')", /\b(?:coming soon|in the works|stay tuned|roadmap)\b/i],
  ["an en or em dash", /[\u2013\u2014]/],
];

/** "planned" may stand only beside these. */
const PLANNED_OK = /(?:Android Auto|Mac|iPhone|Apple)/i;

/** Where a name of a lookup service stands, the same block must say lookups are off until switched on. */
const SERVICES = /\b(?:MusicBrainz|LRCLIB|lookups?)\b/i;
const SWITCH = /\b(?:switch(?:ed)?(?: \w+){0,3} on|switched on|lookups on|lookups off|you ask|left alone|off until)\b/i;

/** Proton Drive sync must not be claimed. */
const SYNC_CLAIMS = [
  /\bsync(?:s|ed|ing)?\b[^.]{0,60}\b(?:both ways|your devices|automatically|in the background|your library|the phone and the PC)\b/i,
  /\bkeeps?\b[^.]{0,40}\bin sync\b/i,
];

/** Every problem in one page's text: [string]. `text` has one block per line. */
export function copyProblems(text, { licence = true } = {}) {
  const out = [];
  const near = (m) => text.slice(Math.max(0, m.index - 30), m.index + m[0].length + 30).replace(/\s+/g, " ").trim();
  for (const [name, re] of [...BANNED, ...TONE]) {
    const m = re.exec(text);
    if (m) out.push(`${name}: "${near(m)}"`);
  }
  for (const line of text.split("\n")) {
    if (/\bplanned\b/i.test(line) && !PLANNED_OK.test(line)) out.push(`"planned" beside something other than Android Auto or the Apple side: "${line.slice(0, 120)}"`);
    if (SERVICES.test(line) && !SWITCH.test(line)) out.push(`a lookup is mentioned without saying it is off until switched on: "${line.slice(0, 140)}"`);
    for (const re of SYNC_CLAIMS) {
      const m = re.exec(line);
      if (m) out.push(`Proton Drive sync reads as a claim: "${m[0]}"`);
    }
  }
  if (!licence) {
    const m = /\bopen[ -]source\b|\bMIT\b/i.exec(text);
    if (m) out.push(`"${m[0]}" without a LICENSE file in the app: "${near(m)}"`);
  }
  return out;
}

/** How often `text` names YouTube. */
export const youtubeCount = (text) => (text.match(/youtube/gi) ?? []).length;
