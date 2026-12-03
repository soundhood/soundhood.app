#!/usr/bin/env node
// Serves dist/ the way Netlify does: the headers of dist/_headers, the redirects of dist/_redirects,
// the 404 page, and compressed text. For looking at the site, the pictures and Lighthouse.
//
//   node tools/serve.mjs [port] [folder]
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { SITE_ROOT } from "../scripts/app-source.mjs";

const TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json",
  ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8", ".xml": "application/xml",
};

/** The rules of a Netlify _headers file: [{ path, headers }]. */
export function readHeaders(text) {
  const rules = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim() || line.startsWith("#")) continue;
    if (!/^\s/.test(line)) rules.push({ path: line.trim(), headers: [] });
    else {
      const i = line.indexOf(":");
      rules.at(-1).headers.push([line.slice(0, i).trim(), line.slice(i + 1).trim()]);
    }
  }
  return rules;
}
const matches = (rule, pathname) => (rule.endsWith("*") ? pathname.startsWith(rule.slice(0, -1)) : rule === pathname);

/** Starts the server. Resolves to { url, close }. */
export function serve({ dir = path.join(SITE_ROOT, "dist"), port = 0 } = {}) {
  const rules = readHeaders(readFileSync(path.join(dir, "_headers"), "utf8"));
  const redirects = new Map(
    readFileSync(path.join(dir, "_redirects"), "utf8").split(/\r?\n/).filter((l) => l.startsWith("/")).map((l) => { const [a, b, c] = l.trim().split(/\s+/); return [a, [b, Number(c ?? 301)]]; }),
  );
  const server = createServer((req, res) => {
    const { pathname } = new URL(req.url, "http://x");
    for (const r of rules) if (matches(r.path, pathname)) for (const [k, v] of r.headers) res.setHeader(k, v);
    const redirect = redirects.get(pathname.replace(/\/$/, ""));
    if (redirect) return res.writeHead(redirect[1], { Location: redirect[0] }).end();
    let file = path.normalize(path.join(dir, decodeURIComponent(pathname)));
    let status = 200;
    if (!file.startsWith(dir)) return res.writeHead(400).end();
    if (existsSync(file) && statSync(file).isDirectory()) {
      if (!pathname.endsWith("/")) return res.writeHead(301, { Location: pathname + "/" }).end();
      file = path.join(file, "index.html");
    }
    if (!existsSync(file) || /[\\/]_(headers|redirects)$/.test(file)) {
      file = path.join(dir, "404.html");
      status = 404;
    }
    let body = readFileSync(file);
    const type = TYPES[path.extname(file)] ?? "application/octet-stream";
    res.setHeader("Content-Type", type);
    if (/^text|json|xml|svg/.test(type)) {
      const accept = req.headers["accept-encoding"] ?? "";
      if (/\bbr\b/.test(accept)) {
        body = brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } });
        res.setHeader("Content-Encoding", "br");
      } else if (/\bgzip\b/.test(accept)) {
        body = gzipSync(body);
        res.setHeader("Content-Encoding", "gzip");
      }
      res.setHeader("Vary", "Accept-Encoding");
    }
    res.setHeader("Content-Length", body.length);
    res.writeHead(status).end(req.method === "HEAD" ? undefined : body);
  });
  return new Promise((done) => server.listen(port, "127.0.0.1", () => done({ url: `http://localhost:${server.address().port}`, close: () => server.close() })));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { url } = await serve({ port: Number(process.argv[2] ?? 4321), dir: path.resolve(process.argv[3] ?? path.join(SITE_ROOT, "dist")) });
  console.log(`The built site, with its real headers: ${url}`);
}
