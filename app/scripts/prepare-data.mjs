// Copies what the site needs from data/ to public/data/. Never copies golden labels or sealed price bids.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { parse } from "yaml";

const app = join(dirname(fileURLToPath(import.meta.url)), "..");
const data = join(app, "../data");
const out = join(app, "public/data/T1");
const json = (path) => JSON.parse(readFileSync(path, "utf8"));
const save = (path, value) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(value));
};

rmSync(join(app, "public/data"), { recursive: true, force: true });
const tender = parse(readFileSync(join(data, "config/T1.yaml"), "utf8"));
const bids = [];
const replies = [];
let missing = 0;
let first;
for (const { bid, name } of json(join(data, "generated/T1/register.json"))) {
  const r = json(join(data, "results/T1/ai", `${bid}.json`));
  first ??= r;
  const own = (d) => !d.file.startsWith("reply/");
  bids.push({
    bid,
    name,
    findings: r.criteria,
    warnings: r.warnings,
    documents: r.documents.filter(own),
    category: r.enterprise.category?.toLowerCase().split(" ")[0] ?? null,
    activity: r.enterprise.activity?.toLowerCase() ?? null,
    localContent: r.local_content === null ? null : Number(r.local_content),
  });
  const source = join(data, "generated/T1/bids", bid);
  if (existsSync(source)) cpSync(source, join(out, "bids", bid), { recursive: true });
  else missing++;
  if (r.after_reply) {
    replies.push(bid);
    save(join(out, "replies", `${bid}.json`), {
      findings: r.after_reply,
      refused: r.refused_replies,
      documents: r.documents.filter((d) => !own(d)),
    });
    cpSync(join(data, "generated/T1/replies", bid), join(out, "bids", bid, "reply"), { recursive: true });
  }
}
save(join(out, "bundle.json"), { tender, bids, replies, model: first.model, threshold: Number(first.threshold) });
for (const file of readdirSync(join(data, "results/T1/prices"))) {
  const { bid, unit_price } = json(join(data, "results/T1/prices", file));
  save(join(out, "prices", file), { bid, unit_price });
}
cpSync(join(data, "generated/T1/tender"), join(out, "tender"), { recursive: true });
const viewer = createRequire(createRequire(import.meta.url).resolve("react-pdf")).resolve(
  "pdfjs-dist/build/pdf.worker.min.mjs",
);
cpSync(viewer, join(app, "public/pdf.worker.min.mjs"));
console.log(`Prepared ${bids.length} bids${missing ? `; PDFs missing for ${missing} (run the generator)` : ""}`);
