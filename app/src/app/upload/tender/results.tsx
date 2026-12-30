"use client";

import { useState } from "react";
import { Bar } from "@/components/ui";
import { decided, READ_LABEL, type Quote, type ReadStatus } from "@/lib/upload";
import type { StepProps } from "./page";
import { Viewer } from "./viewer";

const LOOK: Record<ReadStatus, [string, string, string]> = {
  FOUND: ["✓", "bg-meets-soft text-meets", "bg-meets"],
  GAP: ["!", "bg-fails-soft text-fails", "bg-fails"],
  NOT_FOUND: ["–", "bg-missing-soft text-missing", "bg-missing"],
  CHECK: ["?", "bg-review-soft text-review", "bg-review"],
};

/** Light: the AI's suggestion. Solid: a person's decision. */
function Chip({ status, solid }: { status: ReadStatus; solid?: boolean }) {
  const [mark, light, dark] = LOOK[status];
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 text-xs font-semibold ${solid ? `${dark} text-white` : light}`}
    >
      <span aria-hidden>{mark}</span>
      {READ_LABEL[status]}
    </span>
  );
}

export function ResultsStep({ project, act, busy }: StepProps) {
  const criteria = project.criteria.filter((c) => c.include);
  const bidders = project.bidders.filter((b) => project.findings[b]);
  const made = decided(project.log).findings;
  const [only, setOnly] = useState(false);
  const [cell, setCell] = useState<{ bidder: string; id: string } | null>(null);
  const statusOf = (b: string, id: string) =>
    made[`${b}/${id}`]?.status ?? project.findings[b]?.[id]?.status ?? "CHECK";
  const shown = criteria.filter((c) => !only || bidders.some((b) => statusOf(b, c.id) !== "FOUND"));
  const count = bidders.length * criteria.length;
  const done = bidders.reduce((n, b) => n + criteria.filter((c) => made[`${b}/${c.id}`]).length, 0);

  if (cell) {
    const list = shown.some((c) => c.id === cell.id) ? shown : criteria;
    const at = list.findIndex((c) => c.id === cell.id);
    const go = (n: number) => setCell({ bidder: cell.bidder, id: list[at + n].id });
    return (
      <Review
        key={`${cell.bidder}/${cell.id}`}
        {...{ project, act, busy, cell }}
        back={() => setCell(null)}
        previous={at > 0 ? () => go(-1) : undefined}
        next={at < list.length - 1 ? () => go(1) : undefined}
      />
    );
  }
  return (
    <div className="space-y-4">
      <section className="card flex flex-wrap items-center gap-6 p-4">
        <div className="min-w-64 flex-1">
          <p className="mb-1.5">
            <strong>
              {done} of {count}
            </strong>{" "}
            checked by a person
          </p>
          <Bar value={done} total={count || 1} />
        </div>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={only} onChange={(e) => setOnly(e.target.checked)} />
          Only rows with something to look at
        </label>
      </section>
      <p className="text-muted">
        Light labels are the AI&apos;s suggestions. Solid labels are your decisions. “Answered” means an answer was
        found, not that it is good.
      </p>
      <section className="card overflow-x-auto">
        <table className="grid-table">
          <thead>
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
            {shown.map((c) => (
              <tr key={c.id}>
                <td className="min-w-64">
                  <span className="font-semibold">{c.title}</span>
                  <span className="block text-xs text-muted">
                    {c.section}
                    {c.kind === "judgement" && " · people judge"}
                  </span>
                </td>
                {bidders.map((b) => (
                  <td key={b}>
                    <button
                      onClick={() => setCell({ bidder: b, id: c.id })}
                      aria-label={`${b}, ${c.title}: ${READ_LABEL[statusOf(b, c.id)]}`}
                    >
                      <Chip status={statusOf(b, c.id)} solid={!!made[`${b}/${c.id}`]} />
                    </button>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

function Review({
  project,
  act,
  busy,
  cell,
  back,
  previous,
  next,
}: StepProps & {
  cell: { bidder: string; id: string };
  back: () => void;
  previous?: () => void;
  next?: () => void;
}) {
  const criterion = project.criteria.find((c) => c.id === cell.id)!;
  const finding = project.findings[cell.bidder][cell.id];
  const mine = decided(project.log).findings[`${cell.bidder}/${cell.id}`];
  const [quote, setQuote] = useState<Quote | null>(finding?.evidence[0] ?? null);
  const [reason, setReason] = useState("");
  if (!finding) return <p>This criterion has not been checked for this bidder.</p>;
  const decide = (status: ReadStatus) =>
    act("POST", "decide", { type: "finding", bidder: cell.bidder, criterion: cell.id, status, reason });
  const nameOf = (id: string) => project.files.find((f) => f.id === id)?.name ?? id;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <button className="btn" onClick={back}>
          All results
        </button>
        <button className="btn ml-auto" disabled={!previous} onClick={previous}>
          Previous
        </button>
        <button className="btn" disabled={!next} onClick={next}>
          Next
        </button>
      </div>
      <div className="grid gap-4 lg:grid-cols-[2fr_3fr]">
        <div className="space-y-4">
          <section className="card space-y-2 p-4">
            <p className="text-muted">{cell.bidder}</p>
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-base font-bold">
                {criterion.section} {criterion.title}
              </h2>
              <Chip status={finding.status} />
            </div>
            <p className="text-muted">Asked for: {criterion.requirement}</p>
            {finding.answer && (
              <p>
                <strong>Bidder says:</strong> {finding.answer}
              </p>
            )}
            {finding.gap && (
              <p>
                <strong>Gap:</strong> {finding.gap}
              </p>
            )}
            {finding.why && <p className="font-semibold text-review">{finding.why}</p>}
            {criterion.kind === "judgement" && (
              <p className="text-muted">Whether this is good enough is for people to judge.</p>
            )}
          </section>
          <section className="card p-4">
            <h3 className="font-bold">Evidence</h3>
            {finding.evidence.length === 0 && (
              <p className="mt-1 text-muted">No page to show. Search the bid yourself before you decide.</p>
            )}
            <ul className="mt-2 space-y-2">
              {finding.evidence.map((q, i) => (
                <li key={i}>
                  <button
                    onClick={() => setQuote(q)}
                    aria-pressed={q === quote}
                    className={`w-full rounded border p-2 text-left ${q === quote ? "border-brand bg-brand-soft" : "border-line"}`}
                  >
                    <span className="block text-xs text-muted">
                      {nameOf(q.file)}, page {q.page}
                    </span>
                    “{q.quote}”
                  </button>
                </li>
              ))}
            </ul>
            {finding.lost_quotes > 0 && (
              <p className="mt-2 text-xs text-muted">
                {finding.lost_quotes} of the AI&apos;s quotes could not be found in the bid and were removed.
              </p>
            )}
          </section>
          <section className="card space-y-3 p-4">
            <h3 className="font-bold">Your decision</h3>
            {mine && (
              <p>
                Decided: <Chip status={mine.status} solid /> {mine.reason}
              </p>
            )}
            <label className="block">
              Reason (needed if you change the AI&apos;s result)
              <input className="field block w-full" value={reason} onChange={(e) => setReason(e.target.value)} />
            </label>
            <div className="flex flex-wrap gap-2">
              {(["FOUND", "GAP", "NOT_FOUND"] as const).map((s) => (
                <button
                  key={s}
                  className={s === finding.status ? "btn-main" : "btn"}
                  disabled={busy || (s !== finding.status && !reason.trim())}
                  onClick={() => decide(s)}
                >
                  {s === finding.status ? `Agree: ${READ_LABEL[s]}` : READ_LABEL[s]}
                </button>
              ))}
            </div>
          </section>
        </div>
        <section className="card h-[80vh] overflow-hidden lg:sticky lg:top-4" aria-label="Bid page">
          <Viewer project={project} quotes={finding.evidence} selected={quote} />
        </section>
      </div>
    </div>
  );
}
