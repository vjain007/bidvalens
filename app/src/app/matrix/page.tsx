"use client";

import Link from "next/link";
import { useState } from "react";
import { Bar, Confidence, Notice, OutcomeChip, Page, StatusChip } from "@/components/ui";
import { STATUS_LABEL } from "@/lib/format";
import { checksOf, easyItems, key, progress, resultOf } from "@/lib/logic";
import { useStore } from "@/lib/store";
import type { Bid, Status } from "@/lib/types";

const RESULT = { open: "In progress", qualified: "Qualified", not_qualified: "Not qualified" };

export default function Matrix() {
  const { bundle, state, finding, act, can } = useStore();
  const [status, setStatus] = useState<Status | "">("");
  const [criterion, setCriterion] = useState("");
  const [first, setFirst] = useState(false);
  const { criteria } = bundle.tender;
  const p = progress(bundle, state);

  if (!state.confirmed)
    return (
      <Page title="Evaluation">
        <Notice tone="warn">
          Confirm the evaluation criteria before looking at results.{" "}
          <Link className="font-semibold text-brand underline" href="/setup/">
            Go to criteria
          </Link>
        </Notice>
      </Page>
    );

  const waiting = (b: Bid) =>
    criteria.filter((c) => finding(b, c.id).status === "NEEDS_REVIEW" && !state.decisions[key(b.bid, c.id)]).length;
  const match = (b: Bid) => {
    const columns = criteria.filter((c) => !criterion || c.id === criterion);
    return !status || columns.some((c) => finding(b, c.id).status === status);
  };
  const rows = bundle.bids.filter(match);
  if (first) rows.sort((a, b) => waiting(b) - waiting(a));
  const easy = easyItems(bundle, state, finding);
  const blocked = can({ type: "bulk_accept", items: easy });

  return (
    <Page
      title="Evaluation"
      intro={
        <>
          Light labels are suggestions from reading the documents. Solid labels are an officer&apos;s decisions. Select
          a cell to see the evidence.{" "}
          <Link href="/accuracy/" className="text-brand underline">
            How accurate is this?
          </Link>
        </>
      }
      actions={
        easy.length > 0 && (
          <button
            className="btn"
            data-guide="bulk"
            disabled={!!blocked}
            title={blocked ?? undefined}
            onClick={() => {
              if (
                confirm(
                  `Accept ${easy.length} "Meets" findings that have high confidence? Each is recorded under your role. You can still change any of them before approval.`,
                )
              )
                act({ type: "bulk_accept", items: easy });
            }}
          >
            Accept {easy.length} high-confidence “Meets”
          </button>
        )
      }
    >
      <div className="card flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3">
        <div className="min-w-56 flex-1">
          <p className="mb-1">
            <strong>
              {p.decided} of {p.total}
            </strong>{" "}
            decided
          </p>
          <Bar value={p.decided} total={p.total} />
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
        <label className="flex items-center gap-2">
          Criterion
          <select className="field" value={criterion} onChange={(e) => setCriterion(e.target.value)}>
            <option value="">All</option>
            {criteria.map((c) => (
              <option key={c.id} value={c.id}>
                {c.id} {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={first} onChange={(e) => setFirst(e.target.checked)} />
          Needs review first
        </label>
        <span className="text-muted" aria-live="polite">
          {rows.length} {rows.length === 1 ? "bidder" : "bidders"}
        </span>
      </div>
      <div className="card max-h-[calc(100vh-13rem)] min-h-96 overflow-auto">
        <table className="grid-table">
          <thead className="sticky top-0 z-10 bg-white shadow-[0_1px_0_var(--color-line)]">
            <tr>
              <th>Bidder</th>
              {criteria.map((c) => (
                <th key={c.id} className={criterion === c.id ? "bg-brand-soft" : ""}>
                  {c.id}
                  <span className="block font-normal">{c.name}</span>
                  {c.group && <span className="block font-normal italic">{c.group}</span>}
                </th>
              ))}
              <th>Result</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((b) => {
              const result = resultOf(state, b, bundle.tender);
              return (
                <tr key={b.bid} data-testid={`row-${b.bid}`}>
                  <td className="min-w-52">
                    <strong>{b.bid}</strong> {b.name}
                    {b.warnings.length > 0 && (
                      <span className="block text-xs font-semibold text-review">Warning: see bids received</span>
                    )}
                  </td>
                  {criteria.map((c) => {
                    const f = finding(b, c.id);
                    const d = state.decisions[key(b.bid, c.id)];
                    const asked = state.clarifications[b.bid];
                    return (
                      <td key={c.id} className={`!px-1.5 ${criterion === c.id ? "bg-brand-soft/50" : ""}`}>
                        <Link
                          href={`/review/?bid=${b.bid}&criterion=${c.id}`}
                          className="block rounded px-1 py-0.5 hover:bg-paper"
                          title={f.reason}
                        >
                          {d ? <OutcomeChip outcome={d.outcome} /> : <StatusChip status={f.status} />}
                          <span className="mt-1 block">
                            {!d && asked?.status === "waiting" && asked.items.includes(c.id) ? (
                              <span className="text-xs">Reply awaited</span>
                            ) : (
                              <Confidence finding={f} />
                            )}
                          </span>
                        </Link>
                      </td>
                    );
                  })}
                  <td
                    className={`font-semibold ${result === "qualified" ? "text-meets" : result === "not_qualified" ? "text-fails" : "text-muted"}`}
                  >
                    {result === "open" && checksOf(state, b) === "qualified" ? "Awaiting marks" : RESULT[result]}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!rows.length && <p className="p-5 text-muted">No bidder matches these filters.</p>}
      </div>
    </Page>
  );
}
