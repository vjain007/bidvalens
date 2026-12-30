"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useEffectEvent, useState } from "react";
import { WarningText } from "@/app/intake/page";
import { SecurityCase } from "@/components/security";
import { Confidence, Notice, OutcomeChip, StatusChip } from "@/components/ui";
import { DOCUMENT_LABEL, fieldLabel, moment, OUTCOME_LABEL } from "@/lib/format";
import { hiddenText, key, NOT_ACCEPTED, OVERRIDE_REASONS } from "@/lib/logic";
import { whoIs } from "@/lib/access";
import { useStore } from "@/lib/store";
import type { Bid, CriterionId, Outcome } from "@/lib/types";

const PdfView = dynamic(() => import("@/components/pdf"), { ssr: false });

export default function ReviewPage() {
  return (
    <Suspense>
      <Pick />
    </Suspense>
  );
}

function Pick() {
  const { bundle, state } = useStore();
  const q = useSearchParams();
  const bid = bundle.bids.find((b) => b.bid === q.get("bid")) ?? bundle.bids[0];
  const criterion = bundle.tender.criteria.find((c) => c.id === q.get("criterion"))?.id ?? bundle.tender.criteria[0].id;
  if (!state.confirmed)
    return (
      <Notice tone="warn">
        Confirm the evaluation criteria before looking at results.{" "}
        <Link className="font-semibold text-brand underline" href="/setup/">
          Go to criteria
        </Link>
      </Notice>
    );
  return <Review key={key(bid.bid, criterion)} bid={bid} criterion={criterion} />;
}

function Review({ bid, criterion }: { bid: Bid; criterion: CriterionId }) {
  const { bundle, state, finding, act, can, fileUrl } = useStore();
  const router = useRouter();
  const { criteria } = bundle.tender;
  const f = finding(bid, criterion);
  const k = key(bid.bid, criterion);
  const decision = state.decisions[k];
  const earlier = state.earlier[k] ?? [];
  const asked = state.clarifications[bid.bid];
  const [chosen, setChosen] = useState(0);
  const [overriding, setOverriding] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const evidence = f.evidence[chosen] ?? null;
  const file = evidence?.file ?? bid.documents[0].file;
  const review = f.status === "NEEDS_REVIEW";
  const suggestion: Outcome = f.status === "PASS" ? "MEETS" : "NOT_MET";
  const blocked = can({
    type: "decide",
    bid: bid.bid,
    criterion,
    ai: f.status,
    outcome: suggestion,
    kind: "accept",
    reason: f.reason,
  });

  const go = (b: string, c: string) => router.push(`/review/?bid=${b}&criterion=${c}`);

  /** The next undecided finding, taking those that need judgement first. */
  const next = () => {
    const all = bundle.bids.flatMap((b) => criteria.map((c) => ({ b, c: c.id })));
    const here = all.findIndex((x) => x.b.bid === bid.bid && x.c === criterion);
    const after = [...all.slice(here + 1), ...all.slice(0, here)].filter((x) => !state.decisions[key(x.b.bid, x.c)]);
    const to =
      after.find((x) => x.b.bid === bid.bid) ??
      after.find((x) => finding(x.b, x.c).status === "NEEDS_REVIEW") ??
      after[0];
    if (to) go(to.b.bid, to.c);
    else setMessage("Every finding has been decided.");
  };

  const accept = () => {
    if (review || decision) return;
    setMessage(
      act({
        type: "decide",
        bid: bid.bid,
        criterion,
        ai: f.status,
        outcome: suggestion,
        kind: "accept",
        reason: f.reason,
      }),
    );
  };

  const press = useEffectEvent((e: KeyboardEvent) => {
    const typing = e.target instanceof HTMLElement && e.target.closest("input, textarea, select, dialog");
    if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "a" && !blocked) accept();
    else if (e.key === "o" && !blocked) {
      e.preventDefault();
      setOverriding(true);
    } else if (e.key === "n") next();
  });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => press(e);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  const conflict = f.evidence.some((e) => e.alternatives.length);
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(24rem,30rem)_1fr]">
      <div className="space-y-3 lg:max-h-[calc(100vh-10rem)] lg:overflow-y-auto lg:pr-1">
        <div>
          <Link href="/matrix/" className="text-brand underline">
            All bidders
          </Link>
          <h1 className="mt-1 text-lg font-bold">
            {bid.bid} {bid.name}
          </h1>
        </div>
        <nav aria-label="Criteria for this bidder" className="flex flex-wrap gap-1">
          {criteria.map((c) => {
            const s = finding(bid, c.id).status;
            const done = state.decisions[key(bid.bid, c.id)];
            const mark = done ? (done.outcome === "MEETS" ? "✓" : "✕") : s === "PASS" ? "" : "•";
            return (
              <button
                key={c.id}
                onClick={() => go(bid.bid, c.id)}
                aria-current={c.id === criterion ? "true" : undefined}
                title={c.name}
                className={`rounded border px-2 py-1 text-xs font-semibold ${c.id === criterion ? "border-brand bg-brand text-white" : "border-line bg-white hover:bg-paper"}`}
              >
                {c.id} {mark}
              </button>
            );
          })}
        </nav>
        {hiddenText(bundle.tender, bid) && <SecurityCase bid={bid} />}
        {bid.warnings
          .filter((w) => w !== hiddenText(bundle.tender, bid))
          .map((w, i) => (
            <Notice key={i} tone="warn">
              <WarningText warning={w} />
            </Notice>
          ))}
        <section className="card p-4" aria-label="Finding">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold">
              {criterion} {criteria.find((c) => c.id === criterion)!.name}
            </h2>
            <span className="flex items-center gap-2" data-testid="ai-status">
              <StatusChip status={f.status} />
              <Confidence finding={f} />
            </span>
          </div>
          <p className="mt-2">{f.reason}</p>
          <p className="mt-1 text-xs text-muted">
            Suggested by: {bundle.source}
            {state.updated[k] && ", after the bidder's reply"}. Confidence: {f.confidence}
          </p>
          {f.steps.length > 0 && (
            <>
              <h3 className="mt-3 font-semibold">How it was worked out</h3>
              <ol className="mt-1 list-inside list-decimal space-y-0.5">
                {f.steps.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ol>
            </>
          )}
        </section>
        <section className="card p-4" aria-label="Evidence">
          <h2 className="font-bold">Evidence</h2>
          {conflict && (
            <p className="mt-1 text-review">The two readings of at least one item differ. Both are shown.</p>
          )}
          {f.evidence.length ? (
            <ul className="mt-2 space-y-1.5">
              {f.evidence.map((e, i) => (
                <li key={i}>
                  <button
                    onClick={() => setChosen(i)}
                    aria-pressed={i === chosen}
                    className={`w-full rounded border px-3 py-2 text-left ${i === chosen ? "border-brand bg-brand-soft" : "border-line hover:bg-paper"}`}
                  >
                    <span className="block text-xs text-muted">
                      {fieldLabel(e.field, e.period)}.{" "}
                      {DOCUMENT_LABEL[bid.documents.find((d) => d.file === e.file)?.type ?? ""] ?? "Bidder's reply"},
                      page {e.page}
                    </span>
                    <span className="font-semibold">{e.raw}</span>
                    {e.english && <span className="block">In English: {e.english}</span>}
                    {e.alternatives.length > 0 && (
                      <span className="block text-review">Other reading: {e.alternatives.map(String).join(", ")}</span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-muted">
              Nothing in the bid supports this requirement. You can look through its documents on the right.
            </p>
          )}
          {!f.evidence.length && (
            <ul className="mt-2 grid gap-1">
              {bid.documents.map((d) => (
                <li key={d.file}>
                  <a className="text-brand underline" href={fileUrl(bid.bid, d.file)} target="_blank" rel="noreferrer">
                    {d.file}
                  </a>{" "}
                  {DOCUMENT_LABEL[d.type]}
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card space-y-3 p-4" aria-label="Decision" data-guide="decide">
          <h2 className="font-bold">Officer&apos;s decision</h2>
          {decision && (
            <p data-testid="decision">
              <OutcomeChip outcome={decision.outcome} /> {decision.reason}
              {decision.note && `. ${decision.note}`}
              <span className="block text-xs text-muted">
                {whoIs(decision.by)}, {moment(decision.at)}
              </span>
            </p>
          )}
          {earlier.length > 0 && (
            <details>
              <summary className="text-muted">Earlier decisions ({earlier.length})</summary>
              {earlier.map((d, i) => (
                <p key={i} className="mt-1">
                  {OUTCOME_LABEL[d.outcome]}. {d.reason} ({moment(d.at)})
                </p>
              ))}
            </details>
          )}
          {asked?.items.includes(criterion) && (
            <p className="text-muted">
              Clarification:{" "}
              {
                { waiting: "reply awaited", replied: "reply received", no_reply: "no reply by the deadline" }[
                  asked.status
                ]
              }
              .{" "}
              <Link className="text-brand underline" href={`/clarifications/?bid=${bid.bid}`}>
                View
              </Link>
              {asked.answer && (
                <span className="mt-1 block whitespace-pre-wrap border-l-2 border-line pl-3">
                  {asked.answer.text.slice(0, 600)}
                </span>
              )}
            </p>
          )}
          {blocked ? (
            <p className="text-muted">{blocked}</p>
          ) : overriding || (review && !decision) ? (
            <Decide
              review={review && !decision}
              start={review ? null : suggestion === "MEETS" ? "NOT_MET" : "MEETS"}
              onCancel={review && !decision ? undefined : () => setOverriding(false)}
              onSave={(outcome, reason, note) => {
                const error = act({
                  type: "decide",
                  bid: bid.bid,
                  criterion,
                  ai: f.status,
                  outcome,
                  kind: review ? "review" : "override",
                  reason,
                  note,
                });
                setMessage(error);
                if (!error) setOverriding(false);
              }}
            />
          ) : (
            <div className="flex flex-wrap gap-2">
              {!decision && (
                <button className="btn-main" onClick={accept}>
                  Accept: {OUTCOME_LABEL[suggestion].toLowerCase()}
                </button>
              )}
              <button className="btn" onClick={() => setOverriding(true)}>
                {decision ? "Change decision" : "Override"}
              </button>
            </div>
          )}
          {!blocked && f.can_clarify && !asked && !decision && (
            <Link className="block text-brand underline" href={`/clarifications/?bid=${bid.bid}`}>
              Ask the bidder to clarify
            </Link>
          )}
          <button className="btn" onClick={next}>
            Next undecided
          </button>
          {message && (
            <p role="alert" className="text-fails">
              {message}
            </p>
          )}
          <p className="text-xs text-muted">Keys: A accept, O override, N next</p>
        </section>
      </div>
      <div className="card h-[calc(100vh-10rem)] min-h-[32rem] overflow-hidden lg:sticky lg:top-4">
        <PdfView
          url={fileUrl(bid.bid, file)}
          page={evidence?.page ?? 1}
          marks={f.evidence.filter((e) => e.file === file)}
          selected={evidence}
        />
      </div>
    </div>
  );
}

function Decide({
  review,
  start,
  onSave,
  onCancel,
}: {
  review: boolean;
  start: Outcome | null;
  onSave: (outcome: Outcome, reason: string, note: string) => void;
  onCancel?: () => void;
}) {
  const [outcome, setOutcome] = useState<Outcome | null>(start);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  const reasons = review
    ? ["Checked against the page and found correct", NOT_ACCEPTED, ...OVERRIDE_REASONS]
    : OVERRIDE_REASONS;
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (outcome && reason) onSave(outcome, reason, note.trim());
      }}
    >
      <fieldset>
        <legend className="mb-1">{review ? "The reading is not certain. What do you decide?" : "Your decision"}</legend>
        <div className="flex gap-4">
          {(["MEETS", "NOT_MET"] as const).map((o) => (
            <label key={o} className="flex items-center gap-1.5">
              <input type="radio" name="outcome" checked={outcome === o} onChange={() => setOutcome(o)} />
              {OUTCOME_LABEL[o]}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block">
        Reason (required)
        <select className="field mt-1 w-full" value={reason} onChange={(e) => setReason(e.target.value)}>
          <option value="">Choose a reason</option>
          {reasons.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </label>
      <label className="block">
        Note (optional)
        <textarea
          className="field mt-1 w-full"
          rows={2}
          maxLength={500}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>
      {tried && (!outcome || !reason) && (
        <p role="alert" className="text-fails">
          {outcome ? "Choose a reason before saving." : "Choose Meets or Does not meet."}
        </p>
      )}
      <div className="flex gap-2">
        <button className="btn-main">Save decision</button>
        {onCancel && (
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
