"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { call, type Project, type Quote } from "@/lib/upload";

const PdfView = dynamic(() => import("@/components/pdf"), { ssr: false });

/** Shows the page a quote came from. Word and Excel files are shown as plain text. */
export function Viewer({ project, quotes, selected }: { project: Project; quotes: Quote[]; selected: Quote | null }) {
  const file = project.files.find((f) => f.id === selected?.file);
  if (!selected || !file) return <p className="p-6 text-muted">Select a quote to see its page.</p>;
  const base = `projects/${project.id}/files/${file.id}`;
  if (!file.name.toLowerCase().endsWith(".pdf"))
    return (
      <TextPage key={`${file.id}-${selected.page}`} path={`${base}/text?page=${selected.page}`} title={file.name} />
    );
  return (
    <PdfView
      url={`/api/${base}/original`}
      title={file.name}
      page={selected.page}
      marks={quotes.filter((q) => q.file === file.id)}
      selected={selected}
    />
  );
}

function TextPage({ path, title }: { path: string; title: string }) {
  const [text, setText] = useState("Opening the document…");
  useEffect(() => {
    call<{ text: string }>("GET", path).then(
      (r) => setText(r.text),
      (e: Error) => setText(e.message),
    );
  }, [path]);
  return (
    <div className="flex h-full min-h-0 flex-col">
      <strong className="break-all border-b border-line px-3 py-2">{title}</strong>
      <pre className="min-h-0 flex-1 overflow-auto whitespace-pre-wrap p-4 font-sans">{text}</pre>
    </div>
  );
}
