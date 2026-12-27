// A small static server for the built site in out/. For local use and tests only.
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../out");
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".pdf": "application/pdf",
  ".ttf": "font/ttf",
  ".svg": "image/svg+xml",
  ".txt": "text/plain",
};
const port = Number(process.env.PORT ?? 4173);

createServer((request, response) => {
  let path = normalize(join(root, decodeURIComponent(new URL(request.url, "http://localhost").pathname)));
  if (path !== root && !path.startsWith(root + sep)) return response.writeHead(403).end();
  if (existsSync(path) && statSync(path).isDirectory()) path = join(path, "index.html");
  const found = existsSync(path);
  if (!found) path = join(root, "404.html");
  response.writeHead(found ? 200 : 404, { "Content-Type": types[extname(path)] ?? "application/octet-stream" });
  createReadStream(path).pipe(response);
}).listen(port, () => console.log(`http://localhost:${port}`));
