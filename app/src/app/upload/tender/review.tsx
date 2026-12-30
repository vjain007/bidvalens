"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Decide } from "@/components/decide";
import { Notice, OutcomeChip, StatusChip } from "@/components/ui";
import { whoIs } from "@/lib/access";
import { OUTCOME_LABEL } from "@/lib/format";
import type { Outcome } from "@/lib/types";
import { AS_STATUS, outcomeOf, readLabel, when, type Quote } from "@/lib/upload";
import type { StepProps } from "./page";
import { Viewer } from "./viewer";

export function ReviewStep({ project, at, decide, busy, go }: StepProps) {
  const query = useSearchParams();
  const router = useRouter();
  const bidder = at.bidders[Number(query.get("bidder"))] ?? at.bidders[0];
  const criterion = at.criteria.find((c) => c.id === query.get("criterion")) ?? at.criteria[0];
  const finding = project.findings[bidder][criterion.id];
  const mine = at.made.findings[`${bidder}/${criterion.id}`];
  const asked = at.made.letters[bidder];
  const [quote, setQuote] = useState<Quote | null>(finding?.evidence[0] ?? null);
  const [overriding, setOverriding] = useState(false);
  if (!finding) return <Notice tone="warn">This criterion has not been checked for this bidder.</Notice>;

  const unsure = finding.status === "CHECK";
  const suggestion = outcomeOf(finding.status);
  const open = (b: string, c: string) => router.push(go("review", { bidder: at.bidders.indexOf(b), criterion: c }));
  const next = () => {
    const here = at.cells.findIndex((x) => x.bidder === bidder && x.c.id === criterion.id);
    const after = [...at.cells.slice(here + 1), ...at.cells.slice(0, here)].filter((x) => at.undecided.includes(x));
    const to = after.find((x) => x.bidder === bidder) ?? after.find((x) => x.f?.status !== "FOUND") ?? after[0];
    if (to) open(to.bidder, to.c.id);
    else router.push(go("evaluation"));
  };
  const save = async (outcome: Outcome, reason: string) => {
    const status = outcome === "MEETS" ? "FOUND" : finding.status === "NOT_FOUND" ? "NOT_FOUND" : "GAP";
    if (await decide("finding", { bidder, criterion: criterion.id, status, reason })) setOverriding(false);
  };
  const nameOf = (id: string) => project.files.find((f) => f.id === id)?.name ?? id;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(24rem,30rem)_1fr]">
      <div className="space-y-3 lg:max-h-[calc(100vh-10rem)] lg:overflow-y-auto lg:pr-1">
        <div>
          <Link href={go("evaluation")} className="text-brand underline">
            All bidders
          </Link>
          <h1 className="mt-1 text-lg font-bold">{bidder}</h1>
        </div>
        <nav aria-label="Criteria for this bidder" className="flex max-h-32 flex-wrap gap-1 overflow-y-auto">
          {at.criteria.map((c) => {
            const done = at.made.findings[`${bidder}/${c.id}`];
            const mark = done
              ? outcomeOf(done.status) === "MEETS"
                ? "✓"
                : "✕"
              : project.findings[bidder][c.id]?.status === "FOUND"
                ? ""
                : "•";
            return (
              <button
                key={c.id}
                onClick={() => open(bidder, c.id)}
                aria-current={c.id === criterion.id ? "true" : undefined}
                title={c.title}
                className={`rounded border px-2 py-1 text-xs font-semibold ${c.id === criterion.id ? "border-brand bg-brand text-white" : "border-line bg-white hover:bg-paper"}`}
              >
                {c.section || c.id} {mark}
              </button>
            );
          })}
        </nav>
        <section className="card p-4" aria-label="Finding">
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-base font-bold">
              {criterion.section} {criterion.title}
            </h2>
            <StatusChip status={AS_STATUS[finding.status]} label={readLabel(finding.status, criterion)} />
          </div>
          <p className="mt-1 text-muted">Asked for: {criterion.requirement}</p>
          {finding.answer && <p className="mt-2">{finding.answer}</p>}
          {finding.gap && (
            <p className="mt-2">
              <strong>Gap:</strong> {finding.gap}
            </p>
          )}
          {finding.why && <p className="mt-2 font-semibold text-review">{finding.why}</p>}
          {criterion.kind === "judgement" && (
            <p className="mt-2 text-muted">Whether this is good enough is for people to judge.</p>
          )}
          <p className="mt-2 text-xs text-muted">
            Suggested by the AI. Its accuracy on this tender has not been measured.
          </p>
        </section>
        <section className="card p-4" aria-label="Evidence">
          <h2 className="font-bold">Evidence</h2>
          {finding.evidence.length === 0 && (
            <>
              <p className="mt-1 text-muted">
                Nothing in the bid was found for this requirement. Look through its files before you decide.
              </p>
              <ul className="mt-2 grid gap-1">
                {project.files
                  .filter((f) => f.bidder === bidder && f.role === "read")
                  .map((f) => (
                    <li key={f.id}>
                      <button
                        className="break-all text-left text-brand underline"
                        onClick={() => setQuote({ file: f.id, page: 1, quote: "", box: null })}
                      >
                        {f.name}
                      </button>
                    </li>
                  ))}
              </ul>
            </>
          )}
          <ul className="mt-2 space-y-1.5">
            {finding.evidence.map((q, i) => (
              <li key={i}>
                <button
                  onClick={() => setQuote(q)}
                  aria-pressed={q === quote}
                  className={`w-full rounded border px-3 py-2 text-left ${q === quote ? "border-brand bg-brand-soft" : "border-line hover:bg-paper"}`}
                >
                  <span className="block break-all text-xs text-muted">
                    {nameOf(q.file)}, page {q.page}
                  </span>
                  <span className="font-semibold">{q.quote}</span>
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
        <section className="card space-y-3 p-4" aria-label="Decision">
          <h2 className="font-bold">Officer&apos;s decision</h2>
          {mine && (
            <p data-testid="decision">
              <OutcomeChip outcome={outcomeOf(mine.status)} /> {mine.reason || "Agreed with the AI"}
              <span className="block text-xs text-muted">
                {whoIs(mine.by ?? "officer")}, {when(mine.at)}
              </span>
            </p>
          )}
          {asked?.letter.items.includes(criterion.id) && (
            <p className="text-muted">
              Clarification: {asked.reply ? "reply received" : "reply awaited"}.{" "}
              <Link
                className="text-brand underline"
                href={go("clarifications", { bidder: at.bidders.indexOf(bidder) })}
              >
                View
              </Link>
              {asked.reply && (
                <span className="mt-1 block whitespace-pre-wrap border-l-2 border-line pl-3">
                  {asked.reply.text.slice(0, 600)}
                </span>
              )}
            </p>
          )}
          {busy ? (
            <p className="text-muted">
              {project.submitted || project.technical_done
                ? "The report has gone to the chair, so decisions are locked."
                : "Only the evaluation officer can decide here."}
            </p>
          ) : overriding || (unsure && !mine) ? (
            <Decide
              review={unsure && !mine}
              start={unsure ? null : suggestion === "MEETS" ? "NOT_MET" : "MEETS"}
              onCancel={unsure && !mine ? undefined : () => setOverriding(false)}
              onSave={(outcome, reason, note) => void save(outcome, note ? `${reason}. ${note}` : reason)}
            />
          ) : (
            <div className="flex flex-wrap gap-2">
              {!mine && (
                <button className="btn-main" onClick={() => void save(suggestion, "")}>
                  Accept: {OUTCOME_LABEL[suggestion].toLowerCase()}
                </button>
              )}
              <button className="btn" onClick={() => setOverriding(true)}>
                {mine ? "Change decision" : "Override"}
              </button>
            </div>
          )}
          {!busy && finding.status !== "FOUND" && !asked && !mine && (
            <Link
              className="block text-brand underline"
              href={go("clarifications", { bidder: at.bidders.indexOf(bidder) })}
            >
              Ask the bidder to clarify
            </Link>
          )}
          <button className="btn" onClick={next}>
            Next undecided
          </button>
        </section>
      </div>
      <section
        className="card h-[calc(100vh-10rem)] min-h-[32rem] overflow-hidden lg:sticky lg:top-4"
        aria-label="Bid page"
      >
        <Viewer project={project} quotes={finding.evidence} selected={quote} />
      </section>
    </div>
  );
}
