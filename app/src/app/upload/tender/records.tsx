"use client";

import { useState } from "react";
import { OutcomeChip, Page, StatusChip } from "@/components/ui";
import { whoIs } from "@/lib/access";
import { csv, download } from "@/lib/format";
import { AS_STATUS, describeEntry, outcomeOf, readLabel, when, type UploadEntry } from "@/lib/upload";
import type { StepProps } from "./page";

const author = (e: UploadEntry) =>
  e.type === "criteria_suggested" || e.type === "bids_checked" ? "AI reading" : whoIs(e.by ?? "officer");

export function RecordsStep({ project, at }: StepProps) {
  const [chosen, setChosen] = useState("");
  const rows = project.log.map((e, i) => ({
    id: i + 1,
    at: when(e.at),
    who: author(e),
    bidder: ("bidder" in e && e.bidder) || "",
    text: describeEntry(e, project),
  }));
  return (
    <Page
      title={chosen ? "Defensibility record" : "Records and log"}
      actions={
        <>
          <label className="flex items-center gap-2">
            Show
            <select className="field" value={chosen} onChange={(e) => setChosen(e.target.value)}>
              <option value="">Audit log</option>
              {at.bidders.map((b) => (
                <option key={b} value={b}>
                  Record for {b}
                </option>
              ))}
            </select>
          </label>
          {chosen ? (
            <button className="btn" onClick={() => window.print()}>
              Print or save as PDF
            </button>
          ) : (
            <button
              className="btn"
              disabled={!rows.length}
              onClick={() =>
                download(
                  "audit-log.csv",
                  csv([
                    ["Entry", "Time", "By", "Bidder", "Event"],
                    ...rows.map((r) => [r.id, r.at, r.who, r.bidder, r.text]),
                  ]),
                )
              }
            >
              Download full log (CSV)
            </button>
          )}
        </>
      }
    >
      {chosen ? (
        <Record project={project} at={at} bidder={chosen} />
      ) : (
        <>
          <p className="text-muted">
            {rows.length} {rows.length === 1 ? "entry" : "entries"}, newest first. Entries can be added but not changed.
          </p>
          <div className="card max-h-[70vh] overflow-auto">
            <table className="grid-table">
              <thead className="sticky top-0 bg-white">
                <tr>
                  <th>Time</th>
                  <th>By</th>
                  <th>Bidder</th>
                  <th>Event</th>
                </tr>
              </thead>
              <tbody>
                {rows.toReversed().map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap">{r.at}</td>
                    <td className="whitespace-nowrap">{r.who}</td>
                    <td>{r.bidder}</td>
                    <td>{r.text}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!rows.length && <p className="p-5 text-muted">Nothing has been recorded yet.</p>}
          </div>
        </>
      )}
    </Page>
  );
}

function Record({ project, at, bidder }: Pick<StepProps, "project" | "at"> & { bidder: string }) {
  const nameOf = (id: string) => project.files.find((f) => f.id === id)?.name ?? id;
  const done = project.technical_done;
  return (
    <article className="card p-5">
      <header className="flex flex-wrap justify-between gap-4 border-b border-line pb-3">
        <div>
          <h2 className="text-lg font-bold">{bidder}</h2>
          <p className="text-muted">
            {[project.scoring?.number, project.scoring?.title].filter(Boolean).join(", ") || project.name}
          </p>
        </div>
        <p className="text-base font-bold">
          {!done ? "Not yet approved" : project.qualified.includes(bidder) ? "Qualified" : "Not qualified"}
        </p>
      </header>
      <table className="grid-table mt-2">
        <thead>
          <tr>
            <th>Criterion</th>
            <th>AI&apos;s suggestion</th>
            <th>Evidence</th>
            <th>Officer&apos;s decision</th>
          </tr>
        </thead>
        <tbody>
          {at.criteria.map((c) => {
            const f = project.findings[bidder][c.id];
            const d = at.made.findings[`${bidder}/${c.id}`];
            return (
              <tr key={c.id}>
                <td>
                  <strong>
                    {c.section} {c.title}
                  </strong>
                </td>
                <td className="max-w-xs">
                  {f && <StatusChip status={AS_STATUS[f.status]} label={readLabel(f.status, c)} />}
                  <span className="block">{f?.gap || f?.answer || f?.why}</span>
                </td>
                <td className="max-w-xs break-words">
                  {f?.evidence.length ? (
                    [...new Set(f.evidence.map((e) => `${nameOf(e.file)}, page ${e.page}`))].map((p) => (
                      <span key={p} className="block">
                        {p}
                      </span>
                    ))
                  ) : (
                    <span className="text-muted">None found</span>
                  )}
                </td>
                <td className="max-w-xs">
                  {d ? (
                    <>
                      <OutcomeChip outcome={outcomeOf(d.status)} />
                      <span className="block">{d.reason || "Agreed with the AI"}</span>
                      <span className="block text-muted">
                        {whoIs(d.by ?? "officer")}, {when(d.at)}
                      </span>
                    </>
                  ) : (
                    <span className="text-muted">Undecided</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </article>
  );
}
