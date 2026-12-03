#!/usr/bin/env node
// Hygiene lint over every file of the repository, committed or about to be. Ported from the app.
// It refuses: paths inside a Proton Drive folder, private LAN addresses, e-mail addresses other than
// the site's own, Windows user-profile paths, device serials, key and secret files, en and em
// dashes (as characters or HTML entities), and the owner's private words. Those come from the
// HYGIENE_DENY environment variable and from %USERPROFILE%\.soundhood\hygiene-deny.txt, never from
// this repository, and are never printed. Exit 1 on any finding.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { REPO_ROOT, formatFinding } from "./lint/common.mjs";
import { FORBIDDEN_WORD_HASHES, MIN_DENY_LENGTH, parseDenyList, scanPath, scanText } from "./lint/hygiene.mjs";

const MAX_BYTES = 8 * 1024 * 1024;
const denyFile = process.env.HYGIENE_DENY_FILE || path.join(os.homedir(), ".soundhood", "hygiene-deny.txt");
const fileDeny = existsSync(denyFile) ? readFileSync(denyFile, "utf8") : "";
const deny = parseDenyList([process.env.HYGIENE_DENY ?? "", fileDeny].join("\n"));
const hashes = new Set([...FORBIDDEN_WORD_HASHES, ...deny.hashes]);
if (deny.ignored) console.log(`hygiene-lint: ${deny.ignored} HYGIENE_DENY entries shorter than ${MIN_DENY_LENGTH} characters ignored`);

// Tracked files, and new ones that git does not ignore: a leak is caught before its first commit.
const listing = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: REPO_ROOT, maxBuffer: 64 * 1024 * 1024 });
const files = [...new Set(listing.toString("utf8").split("\0").filter(Boolean))];

let scanned = 0;
const findings = [];
for (const file of files) {
  for (const f of scanPath(file, hashes, deny.terms)) findings.push({ file, ...f });
  const abs = path.join(REPO_ROOT, file);
  let bytes;
  try {
    if (statSync(abs).size > MAX_BYTES) continue;
    bytes = readFileSync(abs);
  } catch {
    continue; // listed but deleted on disk
  }
  const utf16 = (bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0xfe && bytes[1] === 0xff);
  if (utf16) bytes = Buffer.from(new TextDecoder(bytes[0] === 0xff ? "utf-16le" : "utf-16be").decode(bytes));
  if (bytes.subarray(0, 8192).includes(0)) continue; // a binary file
  scanned++;
  for (const f of scanText(bytes.toString("utf8"), hashes, deny.terms)) findings.push({ file, ...f });
}
for (const f of findings) console.log(formatFinding(f));
const denyCount = deny.hashes.size + deny.terms.length;
const denyNote = denyCount ? `${denyCount} private words checked${fileDeny ? " (with the local deny file)" : ""}` : "no list of private words";
console.log(`hygiene-lint: ${scanned} text files of ${files.length}, ${denyNote}, ${findings.length} findings`);
process.exit(findings.length ? 1 : 0);
