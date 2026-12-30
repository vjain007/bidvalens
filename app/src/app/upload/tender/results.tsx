"use client";

import Link from "next/link";
import { useState } from "react";
import { Bar, OutcomeChip, Page, StatusChip } from "@/components/ui";
import { STATUS_LABEL } from "@/lib/format";
import type { Status } from "@/lib/types";
import { AS_STATUS, outcomeOf, readLabel, suggested, type ReadStatus, type UploadCriterion } from "@/lib/upload";
import type { StepProps } from "./page";

/** With more criteria than this, a row for each bidder would be too wide to read. */
const WIDEST = 12;

export function ResultsStep({ project, at, decide, busy, go }: StepProps) {
  const { criteria, bidders, made, undecided, clear } = at;
  const [status, setStatus] = useState<Status | "">("");
  const findingOf = (b: string, c: UploadCriterion): ReadStatus => project.findings[b][c.id]?.status ?? "CHECK";
  const matches = (b: string, c: UploadCriterion) => !status || AS_STATUS[findingOf(b, c)] === status;
  const total = at.cells.length;
  const wide = criteria.length > WIDEST;
  const rows = bidders.filter((b) => criteria.some((c) => matches(b, c)));
  const lines = criteria.filter((c) => bidders.some((b) => matches(b, c)));

  const cell = (b: string, c: UploadCriterion) => {
    const f = project.findings[b][c.id];
    const d = made.findings[`${b}/${c.id}`];
    const asked = made.letters[b];
    const words = d ? (outcomeOf(d.status) === "MEETS" ? "Meets" : "Does not meet") : readLabel(findingOf(b, c), c);
    return (
      <td key={`${b}/${c.id}`} className="!px-1.5">
        <Link
          href={go("review", { bidder: bidders.indexOf(b), criterion: c.id })}
          className="block rounded px-1 py-0.5 hover:bg-paper"
          title={f?.gap || f?.answer || f?.why}
          aria-label={`${b}, ${c.title}: ${words}`}
        >
          {d ? (
            <OutcomeChip outcome={outcomeOf(d.status)} />
          ) : (
            <StatusChip status={AS_STATUS[findingOf(b, c)]} label={readLabel(findingOf(b, c), c)} />
          )}
          {!d && asked?.letter.items.includes(c.id) && (
            <span className="mt-1 block text-xs">{asked.reply ? "Reply received" : "Reply awaited"}</span>
          )}
        </Link>
      </td>
    );
  };
  const result = (b: string) => {
    if (undecided.some((x) => x.bidder === b)) return <span className="text-muted">In progress</span>;
    if (at.unmarked.includes(b)) return <span className="text-muted">Awaiting marks</span>;
    const fixed = project.technical_done ? project.qualified : project.submitted?.qualified;
    const yes = fixed ? fixed.includes(b) : suggested(project, at, b).qualifies;
    return <span className={yes ? "text-meets" : "text-fails"}>{yes ? "Qualified" : "Not qualified"}</span>;
  };

  return (
    <Page
      title="Evaluation"
      intro="Light labels are the AI's suggestions. Solid labels are an officer's decisions. Select a cell to see the evidence."
      actions={
        clear.length > 0 && (
          <button
            className="btn"
            disabled={busy}
            onClick={() => {
              if (
                confirm(
                  `Accept ${clear.length} clear results? The AI's accuracy on this tender has not been measured, so look at a few pages first. Each is recorded under your role, and you can still change any of them.`,
                )
              )
                void decide("accept", { items: clear.map((x) => ({ bidder: x.bidder, criterion: x.c.id })) });
            }}
          >
            Accept {clear.length} clear results
          </button>
        )
      }
    >
      <div className="card flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3">
        <div className="min-w-56 flex-1">
          <p className="mb-1">
            <strong>
              {total - undecided.length} of {total}
            </strong>{" "}
            decided
          </p>
          <Bar value={total - undecided.length} total={total || 1} />
        </div>
        <label className="flex items-center gap-2">
          Status
          <select className="field" value={status} onChange={(e) => setStatus(e.target.value as Status | "")}>
            <option value="">All</option>
            {Object.entries(STATUS_LABEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <span className="text-muted" aria-live="polite">
          {wide ? `${lines.length} criteria` : `${rows.length} ${rows.length === 1 ? "bidder" : "bidders"}`}
        </span>
      </div>
      <div className="card max-h-[calc(100vh-13rem)] min-h-64 overflow-auto">
        <table className="grid-table">
          {wide ? (
            <>
              <thead className="sticky top-0 z-10 bg-white shadow-[0_1px_0_var(--color-line)]">
                <tr>
                  <th>Criterion</th>
                  {bidders.map((b) => (
                    <th key={b} className="min-w-28">
                      {b}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {lines.map((c) => (
                  <tr key={c.id}>
                    <td className="min-w-64">
                      <strong>{c.title}</strong>
                      <span className="block text-xs text-muted">
                        {c.section}
                        {c.kind === "judgement" && " · people judge"}
                      </span>
                    </td>
                    {bidders.map((b) => cell(b, c))}
                  </tr>
                ))}
                <tr className="font-semibold">
                  <td>Result</td>
                  {bidders.map((b) => (
                    <td key={b}>{result(b)}</td>
                  ))}
                </tr>
              </tbody>
            </>
          ) : (
            <>
              <thead className="sticky top-0 z-10 bg-white shadow-[0_1px_0_var(--color-line)]">
                <tr>
                  <th>Bidder</th>
                  {criteria.map((c) => (
                    <th key={c.id}>
                      {c.section || c.id}
                      <span className="block font-normal">{c.title}</span>
                      {c.kind === "judgement" && <span className="block font-normal italic">People judge</span>}
                    </th>
                  ))}
                  <th>Result</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((b) => (
                  <tr key={b}>
                    <td className="min-w-52 font-semibold">{b}</td>
                    {criteria.map((c) => cell(b, c))}
                    <td className="font-semibold">{result(b)}</td>
                  </tr>
                ))}
              </tbody>
            </>
          )}
        </table>
        {!rows.length && <p className="p-5 text-muted">Nothing matches this filter.</p>}
      </div>
    </Page>
  );
}
