"use client";

import { useState } from "react";
import { Notice, Page } from "@/components/ui";
import { count, day, rupees } from "@/lib/format";
import { useStore } from "@/lib/store";
import { limitOf } from "@/lib/logic";
import type { Criterion, Tender } from "@/lib/types";

const RULE: Record<string, string> = {
  average_threshold: "Average compared with a limit",
  experience: "Quantity and dates, plus judgement on similar work",
  positive: "Must be above zero",
  valid_on_date: "Valid on a date",
  amount_and_validity_or_exemption: "Amount and validity, or an exemption",
  signed_document: "Present and signed",
  required_if_dealer: "Needed only if the bidder is a dealer",
  fee_or_exemption: "Amount and date paid, or an exemption",
  offer_validity: "The offer's last day",
};

function requirement(c: Criterion): string {
  const p = c.params as Record<string, never>;
  switch (c.rule) {
    case "average_threshold":
      return `Average of FY ${(p.years as string[]).join(", ")}`;
    case "experience":
      return `${(p.options as { orders: number; quantity: number }[]).map((o) => `${o.orders} ${o.orders === 1 ? "order" : "orders"} of ${count(o.quantity)}`).join(", or ")}, completed ${day(p.completed_from)} to ${day(p.completed_to)}. Similar work: ${p.similar_work}`;
    case "positive":
      return `Net worth on the FY ${p.year} balance sheet`;
    case "valid_on_date":
      return `${p.standard} certificate valid on ${day(p.valid_on)}`;
    case "amount_and_validity_or_exemption":
      return `${rupees(p.amount)}, valid to ${day(p.valid_until)} or later. Exempt: ${(p.exempt_categories as string[]).join(" and ")} enterprises that manufacture`;
    case "signed_document":
      return c.name === "Integrity Pact"
        ? "Integrity Pact signed by the bidder"
        : "Signed declaration that the bidder is not debarred";
    case "fee_or_exemption":
      return `${rupees(p.amount)} paid by ${day(p.paid_by)}. Exempt: ${(p.exempt_categories as string[]).join(" and ")} enterprises, except traders`;
    case "offer_validity":
      return `The offer stays open for ${p.days} days, to ${day(p.valid_until)} or later`;
    default:
      return "Signed letter from the manufacturer";
  }
}

/** The method in the tender's own terms, before any bid is looked at. */
function Winner({ tender }: { tender: Tender }) {
  const { award } = tender;
  return (
    <section className="card p-4" aria-labelledby="winner">
      <h2 id="winner" className="text-base font-bold">
        How the winner is chosen
      </h2>
      <p className="mt-1">{tender.about.winner}</p>
      {award.method === "QCBS" && (
        <>
          <div className="mt-3 flex max-w-2xl text-sm font-semibold text-white" aria-hidden>
            <div className="bg-brand px-3 py-1.5" style={{ width: `${award.technical_weight}%` }}>
              Quality {award.technical_weight}%
            </div>
            <div className="bg-meets px-3 py-1.5" style={{ width: `${award.price_weight}%` }}>
              Price {award.price_weight}%
            </div>
          </div>
          <ul className="mt-3 list-inside list-disc space-y-0.5">
            <li>
              Quality is marked out of 100: {award.marks.map((m) => `${m.name.toLowerCase()} ${m.max}`).join(", ")}.
            </li>
            <li>A bid needs at least {award.minimum_marks} marks. Below that, its price is never opened.</li>
            <li>The best quality and the lowest price each score 100. Others score in proportion.</li>
            <li>
              A price more than {award.low_price.below_estimate_percent}% below the estimate of{" "}
              {rupees(tender.estimated_value)} must be explained before the committee decides.
            </li>
          </ul>
          <p className="mt-2 text-muted">
            This method is called QCBS (Quality and Cost Based Selection). Tender clause {award.clause}.
          </p>
        </>
      )}
    </section>
  );
}

export default function Setup() {
  const { bundle, state, act, can, dataUrl } = useStore();
  const t = bundle.tender;
  const average = limitOf(t);
  const published = Number(average.params.threshold);
  const { as_issued: issued, dates } = t;
  const [limit, setLimit] = useState(String(state.c1Limit ?? published));
  const value = Number(limit.replaceAll(",", ""));
  const valid = Number.isFinite(value) && value > 0;
  const locked = can({ type: "confirm_criteria", c1Limit: published });
  const editing = !state.confirmed && !locked;
  return (
    <Page
      title="Evaluation criteria"
      intro="Set up from the published tender documents. Check each against its clause, then confirm. Bids are judged only on confirmed criteria."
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
            data-guide="confirm"
            disabled={!!locked || !valid}
            title={locked ?? undefined}
            onClick={() => act({ type: "confirm_criteria", c1Limit: value, criterion: average.id })}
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
      {issued && dates.corrigendum && (
        <Notice tone="warn">
          <strong>Corrigendum 1 changed this tender on {day(dates.corrigendum)}.</strong> The turnover limit fell from{" "}
          {rupees(issued.c1_threshold)} to {rupees(published)}, and the due date moved from {day(issued.due)} to{" "}
          {day(dates.due)}. The values below are the amended ones.{" "}
          <a
            className="text-brand underline"
            href={dataUrl(`tender/${t.files.corrigendum}`)}
            target="_blank"
            rel="noreferrer"
          >
            Open the corrigendum
          </a>
        </Notice>
      )}
      <Winner tender={t} />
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
                <td className="font-semibold">
                  {c.name}
                  {c.group && <span className="block text-xs font-normal text-muted">{c.group}</span>}
                </td>
                <td className="max-w-xl">
                  {requirement(c)}
                  {c.id === average.id && (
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
                        <span className="text-review">
                          Differs from the published limit. {c.id} will be recalculated.
                        </span>
                      )}
                      {editing && !valid && <span className="text-fails">Enter an amount in rupees.</span>}
                    </label>
                  )}
                </td>
                <td>{RULE[c.rule]}</td>
                <td>
                  <a
                    className="text-brand underline"
                    href={dataUrl(`tender/${t.files.criteria}`)}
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
        In this demo only the {average.id} limit can be corrected here. Changing another criterion would need the bids
        to be read again.
      </p>
    </Page>
  );
}
