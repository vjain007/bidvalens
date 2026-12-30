"use client";

import { useStore } from "@/lib/store";
import type { Source } from "@/lib/types";

/** Where a rule comes from: the tender's own clause first, then the government document behind it. */
export function Sources({ items }: { items: Source[] }) {
  const { dataUrl } = useStore();
  return (
    <div className="mt-1 max-w-4xl border-l-4 border-line pl-3 text-xs">
      <p className="font-semibold">Where this rule comes from</p>
      <ul className="space-y-0.5">
        {items.map((s) => (
          <li key={s.name}>
            <a
              className="text-brand underline"
              href={(s.file ? dataUrl(`tender/${s.file}`) : s.url!) + (s.page ? `#page=${s.page}` : "")}
              target="_blank"
              rel="noreferrer"
            >
              {s.name}
              {s.page ? `, PDF page ${s.page}` : ""}
            </a>
            : <span className="text-muted">{s.says}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
