// Copies what the site needs from data/ to public/data/. Never copies golden labels or sealed price bids.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { parse } from "yaml";

const app = join(dirname(fileURLToPath(import.meta.url)), "..");
const data = join(app, "../data");
const json = (path) => JSON.parse(readFileSync(path, "utf8"));
const save = (path, value) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(value));
};

function prepare(id) {
  const out = join(app, "public/data", id);
  const generated = join(data, "generated", id);
  const results = join(data, "results", id);
  const tender = parse(readFileSync(join(data, `config/${id}.yaml`), "utf8"));
  // Until the AI has read a tender, the simple reader's results are shown, and labelled as such.
  const reader = existsSync(join(results, "ai")) ? "ai" : "baseline";
  const bids = [];
  const replies = [];
  let missing = 0;
  let first;
  for (const { bid, name } of json(join(generated, "register.json"))) {
    const r = json(join(results, reader, `${bid}.json`));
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
    const source = join(generated, "bids", bid);
    if (existsSync(source)) cpSync(source, join(out, "bids", bid), { recursive: true });
    else missing++;
    if (r.after_reply) {
      replies.push(bid);
      save(join(out, "replies", `${bid}.json`), {
        findings: r.after_reply,
        refused: r.refused_replies,
        documents: r.documents.filter((d) => !own(d)),
      });
      cpSync(join(generated, "replies", bid), join(out, "bids", bid, "reply"), { recursive: true });
    }
  }
  const marks = join(generated, "committee-marks.json");
  save(join(out, "bundle.json"), {
    tender,
    bids,
    replies,
    source: reader === "ai" ? `AI (${first.model})` : "Simple reader (no AI)",
    committee: existsSync(marks) ? json(marks) : null,
    threshold: Number(first.threshold),
  });
  for (const file of readdirSync(join(results, "prices"))) {
    const { bid, unit_price } = json(join(results, "prices", file));
    save(join(out, "prices", file), { bid, price: unit_price });
  }
  cpSync(join(generated, "tender"), join(out, "tender"), { recursive: true });
  if (existsSync(join(generated, "explanations")))
    cpSync(join(generated, "explanations"), join(out, "explanations"), { recursive: true });
  const note = missing ? `; PDFs missing for ${missing} (run the generator)` : "";
  console.log(`${id}: prepared ${bids.length} bids, read by ${reader}${note}`);
}

rmSync(join(app, "public/data"), { recursive: true, force: true });
for (const id of ["T1", "T2"]) prepare(id);
// A summary with counts only. The answer key itself stays out of the site.
save(join(app, "public/data/quality.json"), {
  ...json(join(data, "results/quality.json")),
  outside: json(join(data, "results/outside.json")),
});
const viewer = createRequire(createRequire(import.meta.url).resolve("react-pdf")).resolve(
  "pdfjs-dist/build/pdf.worker.min.mjs",
);
cpSync(viewer, join(app, "public/pdf.worker.min.mjs"));
