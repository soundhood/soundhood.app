// Where the copied files come from: the app's repository, at one pinned commit. Every script that
// copies something reads it through here, with `git show`, so what is on disk over there (another
// branch, half done work) never matters.
//
// To move to a newer app: change APP_COMMIT, take the pictures of design/devices/ and the lyrics
// pictures again at that commit (scripts/device-pictures.config.mjs, scripts/lyrics-picture.spec.mjs)
// and set PICTURES_COMMIT to it, run `npm run sync:tokens` and `npm run sync:shots`, look at the pages,
// and commit the result. tools/copies-check.mjs fails while the two commits differ.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** The app commit every copied file comes from. */
export const APP_COMMIT = "294588552b5faac909343f417349b86c2c2f145d";
/**
 * The app commit the pictures taken in this repository come from: design/devices/ and
 * design/lyrics-placeholder*.png. They are not copies, so nothing else ties them to APP_COMMIT.
 */
export const PICTURES_COMMIT = "294588552b5faac909343f417349b86c2c2f145d";
/** The branch it was on, for the notes. */
export const APP_BRANCH = "feat/owner-round-1";
/** The app version at that commit (app/src-tauri/tauri.conf.json). */
export const APP_VERSION = "0.3.10";

export const SITE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
/** The app's repository: the folder beside this one, or SOUNDHOOD_REPO. */
export const APP_REPO = path.resolve(SITE_ROOT, process.env.SOUNDHOOD_REPO ?? "../Soundhood");
/** The list of every copied file, with where it came from and its fingerprint. */
export const COPIES_FILE = path.join(SITE_ROOT, "src", "data", "copies.json");

export const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

/** True when the app's repository is here and knows the pinned commit. */
export function appRepoAvailable() {
  if (!existsSync(APP_REPO)) return false;
  try {
    execFileSync("git", ["cat-file", "-e", `${APP_COMMIT}^{commit}`], { cwd: APP_REPO, stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

/** The bytes of one file of the app at the pinned commit. */
export function appFile(file) {
  return execFileSync("git", ["show", `${APP_COMMIT}:${file}`], { cwd: APP_REPO, maxBuffer: 64 * 1024 * 1024 });
}

/** The files of the app below `dir` at the pinned commit. */
export function appFiles(dir) {
  return execFileSync("git", ["ls-tree", "-r", "--name-only", APP_COMMIT, dir], { cwd: APP_REPO })
    .toString("utf8")
    .split("\n")
    .filter(Boolean);
}

/** Stops with a plain message when the app's repository cannot be read. */
export function requireAppRepo() {
  if (appRepoAvailable()) return;
  console.error(`The app's repository with commit ${APP_COMMIT.slice(0, 7)} is not at ${APP_REPO}.`);
  console.error("Put it beside this folder, or set SOUNDHOOD_REPO to where it is.");
  process.exit(2);
}

export function readCopies() {
  return existsSync(COPIES_FILE) ? JSON.parse(readFileSync(COPIES_FILE, "utf8")) : { files: [] };
}

/**
 * Records the copies of one script. `group` names the script, so each rewrites only its own rows.
 * A row: { group, file, from, sourceSha256, sha256 }.
 */
export function writeCopies(group, rows) {
  const kept = readCopies().files.filter((r) => r.group !== group);
  const files = [...kept, ...rows.map((r) => ({ group, ...r }))].sort((a, b) => (a.file < b.file ? -1 : 1));
  const out = {
    about: "Every file copied into this repository, where it came from, and its fingerprint. Written by scripts/sync-*.mjs, checked by tools/copies-check.mjs.",
    app: {
      repo: "soundhood/soundhood",
      commit: APP_COMMIT,
      branch: APP_BRANCH,
      version: APP_VERSION,
      // The words "open source" and "MIT" may stand on a page only while this is true.
      licence: appFiles("LICENSE").length === 1,
    },
    files,
  };
  writeFileSync(COPIES_FILE, JSON.stringify(out, null, 2) + "\n");
}
