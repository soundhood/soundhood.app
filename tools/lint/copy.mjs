// The rules for the words on the pages. Pure functions over text, so each rule is unit-tested.

const code = (...points) => String.fromCodePoint(...points);
// Soft hyphens, zero-width characters and joiners: invisible, so they must not hide a word.
const INVISIBLE = new RegExp(`[${code(0xad)}${code(0x200b)}-${code(0x200d)}${code(0x2060)}${code(0xfeff)}]`, "g");
const DASHES = new RegExp(`[${code(0x2013)}${code(0x2014)}]`);

/** Text as a reader sees it: nothing invisible, every run of spaces (of any kind) one space. Lines stay. */
export const plain = (text) => text.replace(INVISIBLE, "").replace(/[^\S\n]+/g, " ");
/** The same on one line. */
export const oneLine = (text) => plain(text).replace(/\s+/g, " ");

/** Never anywhere on the site, in any case. Short words count as whole words, with their endings:
 *  "rip" must not catch "script" or "description". */
export const BANNED = [
  ["free music", /free[\s-]+music/i],
  ["rip", /\b(?:rip|rips|ripped|ripping)\b/i],
  ["ripper", /rippers?\b/i],
  ["downloader", /downloader/i],
  ["download YouTube", /download(?:s|ed|ing)?[\s-]+(?:\w+[\s-]+){0,5}youtube/i],
  ["grab", /\bgrab(?:s|bed|bing|bers?)?\b/i],
  ["grey area", /grey[\s-]+area/i],
  ["gray area", /gray[\s-]+area/i],
  ["VIP", /\bvips?\b/i],
  ["tier", /\btier(?:s|ed)?\b/i],
  ["perk", /\bperks?\b/i],
  ["unlock", /unlock/i],
];

/** The banned words in any text: [name]. */
export const bannedIn = (text) => BANNED.filter(([, re]) => re.test(oneLine(text))).map(([name]) => name);

/** Tone and honesty: not marketing, no promises. */
export const TONE = [
  ["an exclamation mark", /!/],
  ["a marketing adjective", /\b(?:seamless(?:ly)?|blazing(?:ly)?|powerful(?:ly)?|beautiful(?:ly)?|stunning|amazing|effortless(?:ly)?|revolutionary|next-gen|cutting-edge|world-class|lightning-fast|magical)\b/i],
  ["a promise ('coming soon', 'in the works')", /\b(?:coming soon|in the works|stay tuned|roadmap)\b/i],
  ["an en or em dash", DASHES],
];

/** "planned" may stand only beside these. */
const PLANNED_OK = /Android Auto|\b(?:Macs?|macOS|iPhones?|Apple)\b/;

/** Where a lookup service is named, the same block must say lookups are off until switched on. */
const SERVICES = /\b(?:MusicBrainz|LRCLIB|lookups?)\b/i;
const SWITCH = /\b(?:switch(?:ed)?(?: \w+){0,3} on|switched on|lookups on|lookups off|you ask|left alone|off until)\b/i;

/** Proton Drive sync must not be claimed: the word stands only where it is said that there is none. */
const SYNC = /\bsync(?:s|ed|ing|hroni[sz]\w*)?\b/i;
const SYNC_OK = /\b(?:being rebuilt|copies nothing|only check|only looks|no sync)\b/i;

/** Every problem in one page's text: [string]. `text` has one block per line. */
export function copyProblems(text, { licence = true } = {}) {
  const out = [];
  const whole = plain(text);
  const flat = oneLine(text);
  const near = (s, m) => s.slice(Math.max(0, m.index - 30), m.index + m[0].length + 30).trim();
  for (const [name, re] of [...BANNED, ...TONE]) {
    const m = re.exec(flat);
    if (m) out.push(`${name}: "${near(flat, m)}"`);
  }
  for (const line of whole.split("\n")) {
    if (/\bplanned\b/i.test(line) && !PLANNED_OK.test(line)) out.push(`"planned" beside something other than Android Auto or the Apple side: "${line.slice(0, 120)}"`);
    if (SERVICES.test(line) && !SWITCH.test(line)) out.push(`a lookup is mentioned without saying it is off until switched on: "${line.slice(0, 140)}"`);
    if (SYNC.test(line) && !SYNC_OK.test(line)) out.push(`Proton Drive sync reads as a claim: "${line.slice(0, 140)}"`);
  }
  if (!licence) {
    const m = /\bopen[ -]source\b|\bMIT\b/i.exec(flat);
    if (m) out.push(`"${m[0]}" without a LICENSE file in the app: "${near(flat, m)}"`);
  }
  return out;
}

/** Words that run into bold, code or a link without a space: ["does<strong>not"]. */
export function gluedWords(html) {
  const body = html.replace(/<script[^]*?<.script>|<style[^]*?<.style>|<svg[^]*?<.svg>/gi, "");
  const into = [...body.matchAll(/[a-z,;]<(?:strong|em|code|a)[ >][^<]{0,40}/g)];
  const out = [...body.matchAll(/[^<>]{0,12}<.(?:strong|em|code|a)>[A-Za-z]+/g)];
  return [...into, ...out].map((m) => m[0]);
}

/** How often `text` names YouTube. */
export const youtubeCount = (text) => (plain(text).match(/youtube/gi) ?? []).length;
