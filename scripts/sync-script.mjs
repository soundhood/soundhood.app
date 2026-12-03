#!/usr/bin/env node
// Makes the inline script (src/generated/hood.min.js) from src/scripts/hood.js, and writes
// public/_headers with its fingerprint, the only script the site's CSP lets run. Run it after a
// change to hood.js; tools/script-check.mjs fails when it was forgotten.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { transform } from "esbuild";
import { SITE_ROOT } from "./app-source.mjs";

export const MAX_BYTES = 2560;

/** { code, hash, headers } from the script's source. */
export async function buildScript() {
  const source = readFileSync(path.join(SITE_ROOT, "src/scripts/hood.js"), "utf8").replace(/\r\n/g, "\n");
  const out = await transform(source, { minify: true, target: "es2019", legalComments: "none" });
  const code = out.code.trim();
  const hash = createHash("sha256").update(code).digest("base64");
  const headers = `# Netlify's headers, for every page. Written by scripts/sync-script.mjs: the script-src value is the
# fingerprint of the one inline script (src/generated/hood.min.js).
/*
  Content-Security-Policy: default-src 'self'; img-src 'self' data:; style-src 'self'; font-src 'self'; script-src 'sha256-${hash}'; frame-ancestors 'none'
  Strict-Transport-Security: max-age=63072000; includeSubDomains; preload
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer

# Files whose name changes with their content may be kept for a year.
/_astro/*
  Cache-Control: public, max-age=31536000, immutable
`;
  return { code, hash, headers };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.join(SITE_ROOT, "scripts", "sync-script.mjs")) {
  const { code, hash, headers } = await buildScript();
  mkdirSync(path.join(SITE_ROOT, "src/generated"), { recursive: true });
  writeFileSync(path.join(SITE_ROOT, "src/generated/hood.min.js"), code + "\n");
  writeFileSync(path.join(SITE_ROOT, "public/_headers"), headers);
  console.log(`sync-script: ${Buffer.byteLength(code)} bytes of ${MAX_BYTES}, sha256-${hash}`);
  if (Buffer.byteLength(code) > MAX_BYTES) process.exit(1);
}
