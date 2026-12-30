// The static export writes preload files as __next.page/__PAGE__.txt, but pages request __next.page.__PAGE__.txt.
// Copy each to the requested name so moving between screens does not cause 404s.
import { copyFileSync, existsSync, globSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const out = join(dirname(fileURLToPath(import.meta.url)), "../out");
let copied = 0;
for (const file of globSync("**/__next.*/**/*.txt", { cwd: out })) {
  const parts = file.split(/[\\/]/);
  const start = parts.findIndex((p) => p.startsWith("__next."));
  const target = join(out, ...parts.slice(0, start), parts.slice(start).join("."));
  if (existsSync(target)) continue;
  copyFileSync(join(out, file), target);
  copied++;
}
console.log(`Export: ${copied} preload files renamed in ${relative(process.cwd(), out) + sep}`);
