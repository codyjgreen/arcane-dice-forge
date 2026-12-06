#!/usr/bin/env node
/**
 * Tiny static file server for the preview bench.
 *
 * Serves the repository root, so the bench page can import the module's real scripts and textures.
 * Development only: nothing in tools/ ships in module.zip, and the server binds to localhost.
 *
 *   node serve.mjs            -> http://127.0.0.1:8173/tools/preview/
 *   PORT=9000 node serve.mjs
 *
 * One write route: POST /__capture/<name>.png saves a frame the bench rendered into tools/preview/.captures/
 * (used to record the gallery animations; the folder is git-ignored). Nothing else can be written.
 */
import { createServer } from "node:http";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL("../..", import.meta.url)));
const PORT = Number(process.env.PORT) || 8173;
const HOST = process.env.HOST || "127.0.0.1";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".glb": "model/gltf-binary",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".ttf": "font/ttf",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8"
};

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    if (req.method === "POST" && url.pathname.startsWith("/__capture/")) {
      const name = decodeURIComponent(url.pathname.slice("/__capture/".length));
      if (!/^[A-Za-z0-9_.-]+\.png$/.test(name)) {
        res.writeHead(400, { "Content-Type": "text/plain" }).end("Bad name");
        return;
      }
      const dir = join(ROOT, "tools", "preview", ".captures");
      await mkdir(dir, { recursive: true });
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      await writeFile(join(dir, name), Buffer.concat(chunks));
      res.writeHead(200, { "Content-Type": "text/plain" }).end("saved");
      return;
    }
    let rel = decodeURIComponent(url.pathname);
    if (rel.endsWith("/")) rel += "index.html";
    const file = resolve(join(ROOT, normalize(rel)));
    // never serve anything outside the repository
    if (file !== ROOT && !file.startsWith(ROOT + sep)) {
      res.writeHead(403, { "Content-Type": "text/plain" }).end("Forbidden");
      return;
    }
    const info = await stat(file);
    if (info.isDirectory()) {
      res.writeHead(302, { Location: `${url.pathname}/` }).end();
      return;
    }
    const body = await readFile(file);
    res.writeHead(200, {
      "Content-Type": TYPES[extname(file).toLowerCase()] ?? "application/octet-stream",
      "Cache-Control": "no-store"
    });
    res.end(body);
  } catch (err) {
    const missing = err?.code === "ENOENT" || err?.code === "ENOTDIR";
    res.writeHead(missing ? 404 : 500, { "Content-Type": "text/plain" })
      .end(missing ? "Not found" : String(err));
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Arcane Dice Forge preview bench: http://${HOST}:${PORT}/tools/preview/`);
});
