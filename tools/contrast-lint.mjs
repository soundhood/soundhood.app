#!/usr/bin/env node
// Contrast lint. Ported from the app: every pair of text colour and surface the site puts together,
// from the copied tokens, in the default values and under prefers-contrast: more. Text needs 4.5:1.
// The pairs are the RULES table in lint/contrast.mjs; that the stylesheets use no other text colour is
// token-lint's part. Text made fainter with opacity is not measured.
import { readFileSync } from "node:fs";
import path from "node:path";
import { checkContrast, formatRatio } from "./lint/contrast.mjs";
import { REPO_ROOT } from "./lint/common.mjs";

const { rows } = checkContrast(readFileSync(path.join(REPO_ROOT, "src/design/tokens.css"), "utf8"));
const bad = rows.filter((r) => r.verdict === "fail" || r.verdict === "error");
for (const r of bad) console.log(`${r.mode}  ${r.fg} on ${r.bg}  ${r.ratio === null ? "-" : formatRatio(r.ratio)}  needs ${r.min}  (${r.error ?? r.why})`);
console.log(`contrast-lint: ${rows.length} pairs, ${rows.filter((r) => r.verdict === "pass").length} pass, ${rows.filter((r) => r.verdict === "report").length} reported only, ${bad.length} failing`);
process.exit(bad.length ? 1 : 0);
