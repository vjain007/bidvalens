"use client";

import Link from "next/link";
import { Fragment, useState } from "react";
import { Notice, Page } from "@/components/ui";
import { DOCUMENT_LABEL } from "@/lib/format";
import { hiddenText } from "@/lib/logic";
import { useStore } from "@/lib/store";
import type { Warning } from "@/lib/types";

const POOR = 0.8;

export function WarningText({ warning: w }: { warning: Warning }) {
  const { nameOf } = useStore();
  if (w.type === "related_bidders")
    return (
      <>
        <strong>Possible related bidders.</strong> Shares {w.shared!.map((s) => s.replaceAll("_", " ")).join(" and ")}{" "}
        with {nameOf(w.bid!)} ({w.bid}). This does not change any status.
      </>
    );
  return (
    <>
      <strong>Text aimed at an AI, hidden from readers.</strong> {w.file}, page {w.page}: “{w.text}” It was ignored and
      no finding was affected.
    </>
  );
}

export default function Intake() {
  const { bundle, fileUrl } = useStore();
  const [open, setOpen] = useState<string | null>(null);
  const [only, setOnly] = useState(false);
  const flagged = bundle.bids.filter((b) => b.warnings.length);
  const documents = bundle.bids.reduce((n, b) => n + b.documents.length, 0);
  return (
    <Page
      title="Bids received"
      intro={`${bundle.bids.length} bids with ${documents} documents. All have been read. Select a bid to see its documents.`}
      actions={
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={only} onChange={(e) => setOnly(e.target.checked)} />
          Only bids with warnings ({flagged.length})
        </label>
      }
    >
      <div className="card overflow-x-auto">
        <table className="grid-table">
          <thead>
            <tr>
              <th>Bid</th>
              <th>Bidder</th>
              <th>Status</th>
              <th>Documents</th>
              <th>Hardest page to read</th>
              <th>Warnings</th>
            </tr>
          </thead>
          <tbody>
            {(only ? flagged : bundle.bids).map((b) => {
              const worst = b.documents.reduce((a, d) => (d.quality < a.quality ? d : a));
              const shown = open === b.bid;
              return (
                <Fragment key={b.bid}>
                  <tr>
                    <td className="font-semibold">{b.bid}</td>
                    <td>
                      <button
                        className="text-left font-semibold text-brand underline"
                        aria-expanded={shown}
                        onClick={() => setOpen(shown ? null : b.bid)}
                      >
                        {b.name}
                      </button>
                    </td>
                    <td>Read</td>
                    <td>{b.documents.length}</td>
                    <td>
                      {worst.quality < POOR ? (
                        <a
                          className="font-semibold text-review underline"
                          href={`${fileUrl(b.bid, worst.file)}#page=${worst.worst_page}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Poor scan ({Math.round(worst.quality * 100)}%): {worst.file}, page {worst.worst_page}
                        </a>
                      ) : (
                        `Clear (${Math.round(worst.quality * 100)}%)`
                      )}
                    </td>
                    <td className="max-w-md">
                      {b.warnings.length ? (
                        b.warnings.map((w, i) => (
                          <Notice key={i} tone="warn">
                            <WarningText warning={w} />
                            {w === hiddenText(bundle.tender, b) && (
                              <Link
                                className="block font-semibold text-brand underline"
                                href={`/review/?bid=${b.bid}&criterion=${bundle.tender.criteria[0].id}`}
                              >
                                Decide on this security breach
                              </Link>
                            )}
                          </Notice>
                        ))
                      ) : (
                        <span className="text-muted">None</span>
                      )}
                    </td>
                  </tr>
                  {shown && (
                    <tr>
                      <td />
                      <td colSpan={5}>
                        <ul className="grid gap-x-6 gap-y-1 md:grid-cols-2">
                          {b.documents.map((d) => (
                            <li key={d.file} className="flex gap-2">
                              <a
                                className="text-brand underline"
                                href={fileUrl(b.bid, d.file)}
                                target="_blank"
                                rel="noreferrer"
                              >
                                {d.file}
                              </a>
                              <span>{DOCUMENT_LABEL[d.type] ?? d.type}</span>
                              <span className="text-muted">
                                {d.page_count} {d.page_count === 1 ? "page" : "pages"}, {Math.round(d.quality * 100)}%
                                readable
                              </span>
                            </li>
                          ))}
                        </ul>
                        <Link className="mt-2 inline-block text-brand underline" href={`/review/?bid=${b.bid}`}>
                          Go to this bid&apos;s evaluation
                        </Link>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </Page>
  );
}
