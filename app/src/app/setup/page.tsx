"use client";

import { useState } from "react";
import { Notice, Page } from "@/components/ui";
import { count, day, rupees } from "@/lib/format";
import { useStore } from "@/lib/store";
import type { Criterion } from "@/lib/types";

const RULE: Record<string, string> = {
  average_threshold: "Average compared with a limit",
  experience: "Quantity and dates, plus judgement on similar work",
  positive: "Must be above zero",
  valid_on_date: "Valid on a date",
  amount_and_validity_or_exemption: "Amount and validity, or an exemption",
  signed_document: "Present and signed",
  required_if_dealer: "Needed only if the bidder is a dealer",
};

function requirement(c: Criterion): string {
  const p = c.params as Record<string, never>;
  switch (c.id) {
    case "C1":
      return `Average of FY ${(p.years as string[]).join(", ")}`;
    case "C2":
      return `${(p.options as { orders: number; quantity: number }[]).map((o) => `${o.orders} ${o.orders === 1 ? "order" : "orders"} of ${count(o.quantity)}`).join(", or ")}, completed ${day(p.completed_from)} to ${day(p.completed_to)}. Similar work: ${p.similar_work}`;
    case "C3":
      return `Net worth on the FY ${p.year} balance sheet`;
    case "C4":
      return `${p.standard} certificate valid on ${day(p.valid_on)}`;
    case "C5":
      return `${rupees(p.amount)}, valid to ${day(p.valid_until)} or later. Exempt: ${(p.exempt_categories as string[]).join(" and ")} enterprises that manufacture`;
    case "C6":
      return "Integrity Pact signed by the bidder";
    case "C7":
      return "Signed declaration that the bidder is not debarred";
    default:
      return "Signed letter from the manufacturer";
  }
}

export default function Setup() {
  const { bundle, state, act, can } = useStore();
  const t = bundle.tender;
  const published = Number(t.criteria[0].params.threshold);
  const [limit, setLimit] = useState(String(state.c1Limit ?? published));
  const value = Number(limit.replaceAll(",", ""));
  const valid = Number.isFinite(value) && value > 0;
  const locked = can({ type: "confirm_criteria", c1Limit: published });
  const editing = !state.confirmed && !locked;
  return (
    <Page
      title="Evaluation criteria"
      intro="Set up from the tender documents, including Corrigendum 1. Check each against its clause, then confirm. Bids are judged only on confirmed criteria."
      actions={
        state.confirmed ? (
          <button
            className="btn"
            disabled={!!locked}
            title={locked ?? undefined}
            onClick={() => act({ type: "reopen_criteria" })}
          >
            Reopen to correct
          </button>
        ) : (
          <button
            className="btn-main"
            disabled={!!locked || !valid}
            title={locked ?? undefined}
            onClick={() => act({ type: "confirm_criteria", c1Limit: value })}
          >
            Confirm all criteria
          </button>
        )
      }
    >
      {locked ? (
        <Notice>{locked}</Notice>
      ) : (
        state.confirmed && <Notice>Criteria confirmed. Evaluation results are now available.</Notice>
      )}
      <Notice tone="warn">
        <strong>Corrigendum 1 changed this tender on {day(t.dates.corrigendum)}.</strong> The turnover limit fell from{" "}
        {rupees(t.as_issued.c1_threshold)} to {rupees(published)}, and the due date moved from {day(t.as_issued.due)} to{" "}
        {day(t.dates.due)}. The values below are the amended ones.{" "}
        <a
          className="text-brand underline"
          href="/data/T1/tender/07-corrigendum-1.pdf"
          target="_blank"
          rel="noreferrer"
        >
          Open the corrigendum
        </a>
      </Notice>
      <div className="card overflow-x-auto">
        <table className="grid-table">
          <thead>
            <tr>
              <th>No.</th>
              <th>Criterion</th>
              <th>Requirement</th>
              <th>How it is checked</th>
              <th>Tender clause</th>
            </tr>
          </thead>
          <tbody>
            {t.criteria.map((c) => (
              <tr key={c.id}>
                <td className="font-semibold">{c.id}</td>
                <td className="font-semibold">{c.name}</td>
                <td className="max-w-xl">
                  {requirement(c)}
                  {c.id === "C1" && (
                    <label className="mt-1.5 flex items-center gap-2">
                      At least ₹
                      <input
                        className="field w-36"
                        inputMode="numeric"
                        value={editing ? limit : count(state.c1Limit ?? published)}
                        disabled={!editing}
                        aria-invalid={!valid}
                        onChange={(e) => setLimit(e.target.value)}
                      />
                      {editing && valid && value !== published && (
                        <span className="text-review">Differs from the corrigendum. C1 will be recalculated.</span>
                      )}
                      {editing && !valid && <span className="text-fails">Enter an amount in rupees.</span>}
                    </label>
                  )}
                </td>
                <td>{RULE[c.rule]}</td>
                <td>
                  <a
                    className="text-brand underline"
                    href="/data/T1/tender/04-bid-evaluation-criteria.pdf"
                    target="_blank"
                    rel="noreferrer"
                  >
                    {c.clause}
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-muted">
        In this demo only the C1 limit can be corrected here. Changing another criterion would need the bids to be read
        again.
      </p>
    </Page>
  );
}
