"use client";

import { useEffect, useRef, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import type { Evidence } from "@/lib/types";

type Mark = Pick<Evidence, "page" | "box">;

pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

export default function PdfView({
  url,
  page,
  marks,
  selected,
  title,
}: {
  url: string;
  page: number;
  marks: Mark[];
  selected: Mark | null;
  title?: string;
}) {
  const holder = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [pages, setPages] = useState(0);
  const [shown, setShown] = useState({ url, start: page, page });
  // Follow the chosen evidence, but let the reader turn pages freely in between.
  if (shown.url !== url || shown.start !== page) setShown({ url, start: page, page });
  const at = shown.page;
  const turn = (n: number) => setShown({ ...shown, page: n });

  useEffect(() => {
    const el = holder.current!;
    const watch = new ResizeObserver(() => setWidth(el.clientWidth - 24));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  // The page has no height until it is drawn, so bring the quote into view after drawing as well.
  const mark = useRef<HTMLDivElement | null>(null);
  const bring = () => mark.current?.scrollIntoView({ block: "center", inline: "nearest" });
  const hold = (el: HTMLDivElement | null) => {
    mark.current = el;
    bring();
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
        <strong className="mr-auto break-all">{title ?? url.split("/").slice(5).join("/")}</strong>
        <button className="btn px-2 py-0.5" disabled={at <= 1} onClick={() => turn(at - 1)} aria-label="Previous page">
          ‹
        </button>
        <span>
          Page {at} of {pages || "…"}
        </span>
        <button className="btn px-2 py-0.5" disabled={at >= pages} onClick={() => turn(at + 1)} aria-label="Next page">
          ›
        </button>
        <button
          className="btn px-2 py-0.5"
          disabled={zoom <= 1}
          onClick={() => setZoom(zoom - 0.5)}
          aria-label="Zoom out"
        >
          −
        </button>
        <button
          className="btn px-2 py-0.5"
          disabled={zoom >= 3}
          onClick={() => setZoom(zoom + 0.5)}
          aria-label="Zoom in"
        >
          +
        </button>
        <a className="text-brand underline" href={`${url}#page=${at}`} target="_blank" rel="noreferrer">
          Open file
        </a>
      </div>
      <div ref={holder} className="min-h-0 flex-1 overflow-auto bg-line/50 p-3">
        <Document
          file={url}
          onLoadSuccess={(d) => setPages(d.numPages)}
          loading={<p className="text-muted">Opening the document…</p>}
          error={<p>This document could not be opened.</p>}
        >
          {width > 0 && (
            <div className="relative w-fit shadow" data-testid="pdf-page">
              <Page
                pageNumber={at}
                width={width * zoom}
                renderTextLayer={false}
                renderAnnotationLayer={false}
                onRenderSuccess={bring}
              />
              {marks
                .filter((m) => m.page === at && m.box)
                .map((m, i) => {
                  const [x0, y0, x1, y1] = m.box!;
                  const chosen = m === selected;
                  return (
                    <div
                      key={i}
                      ref={chosen ? hold : undefined}
                      data-testid={chosen ? "highlight" : undefined}
                      aria-hidden
                      className={`absolute rounded-sm mix-blend-multiply ${chosen ? "bg-yellow-300 outline-2 outline-review" : "bg-yellow-200/70"}`}
                      style={{
                        left: `calc(${x0 * 100}% - 3px)`,
                        top: `calc(${y0 * 100}% - 3px)`,
                        width: `calc(${(x1 - x0) * 100}% + 6px)`,
                        height: `calc(${(y1 - y0) * 100}% + 6px)`,
                      }}
                    />
                  );
                })}
            </div>
          )}
        </Document>
      </div>
    </div>
  );
}
