"use client";

import Link from "next/link";
import { useState } from "react";
import { TimeSaved } from "@/components/time-saved";
import { Notice, Page } from "@/components/ui";
import { count, csv, download, moment, rupees } from "@/lib/format";
import { breachOpen, checksOf, key, resultOf, totalMarks } from "@/lib/logic";
import { allocate, type Award, type Offer, type Preference, type PreferenceStep } from "@/lib/ranking";
import { workOf } from "@/lib/savings";
import { useStore } from "@/lib/store";
import type { Bid, PreferenceRules } from "@/lib/types";
import { Sources } from "@/components/sources";
import { QualityResult } from "./combined";

export default function Report() {
  const { bundle, state, act, can, nameOf } = useStore();
  const { criteria, award } = bundle.tender;
  const [message, setMessage] = useState<string | null>(null);
  const undecided = bundle.bids.flatMap((b) =>
    criteria.filter((c) => !state.decisions[key(b.bid, c.id)]).map((c) => ({ b, c })),
  );
  const qualified = bundle.bids.filter((b) => resultOf(state, b, bundle.tender) === "qualified");
  const rejected = bundle.bids.filter((b) => resultOf(state, b, bundle.tender) === "not_qualified");
  const waiting = Object.values(state.clarifications).filter((c) => c.status === "waiting").length;
  const breaches = bundle.bids.filter((b) => breachOpen(state, b, bundle.tender));
  const approve = {
    type: "approve_report",
    qualified: qualified.map((b) => b.bid),
    notQualified: rejected.map((b) => b.bid),
  } as const;
  const open = { type: "open_prices", bids: qualified.map((b) => b.bid) } as const;
  const samples = Object.values(state.decisions).filter((d) => d.demo).length;
  const related = qualified.flatMap((b) =>
    b.warnings
      .filter((w) => w.type === "related_bidders" && b.bid < w.bid! && qualified.some((x) => x.bid === w.bid))
      .map((w) => [b.bid, w.bid!]),
  );
  const unmarked = !undecided.length && qualified.length + rejected.length < bundle.bids.length;
  const noApprove = undecided.length
    ? "Decide every finding first."
    : breaches.length
      ? "Decide on the security breach first."
      : unmarked
        ? "Confirm the quality marks first."
        : can(approve);

  return (
    <Page
      title="Technical report and price bids"
      intro="The chair approves the technical result first. Only then are the price bids of qualified bidders opened."
    >
      <section className="card p-4" aria-labelledby="technical">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="technical" className="text-base font-bold">
            1. Technical result
          </h2>
          {state.approvedAt ? (
            <span className="font-semibold text-meets">Approved by the chair, {moment(state.approvedAt)}</span>
          ) : (
            <span className="flex items-center gap-3 print:hidden">
              {noApprove && <span className="text-muted">{noApprove}</span>}
              <button
                className="btn-main"
                data-guide="approve"
                disabled={!!noApprove}
                onClick={() => setMessage(act(approve))}
              >
                Approve technical report
              </button>
            </span>
          )}
        </div>
        {samples > 0 && (
          <div className="mt-3" data-testid="samples">
            <Notice>
              <strong>Demo note.</strong> {samples} of {bundle.bids.length * criteria.length} checks here are sample
              decisions filled in by the demo. In a real tender, an officer decides them. The log marks each one.
            </Notice>
          </div>
        )}
        {!undecided.length && <TimeSaved work={workOf(bundle.tender.id, bundle)} />}
        {message && (
          <p role="alert" className="mt-2 text-fails">
            {message}
          </p>
        )}
        {undecided.length > 0 && (
          <div className="mt-3">
            <Notice tone="warn">
              <strong>
                {undecided.length} findings are still undecided
                {waiting ? `, and ${waiting} clarifications await a reply` : ""}.
              </strong>
              <details className="mt-1">
                <summary>Show them</summary>
                <ul className="mt-2 grid max-h-52 gap-x-4 gap-y-0.5 overflow-y-auto md:grid-cols-3">
                  {undecided.map(({ b, c }) => (
                    <li key={key(b.bid, c.id)}>
                      <Link className="text-brand underline" href={`/review/?bid=${b.bid}&criterion=${c.id}`}>
                        {b.bid} {c.id} {c.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            </Notice>
          </div>
        )}
        {!state.approvedAt &&
          breaches.map((b) => (
            <div key={b.bid} className="mt-3">
              <Notice tone="stop">
                {b.bid} {b.name} hid text aimed at the AI.{" "}
                <Link
                  className="font-semibold text-brand underline"
                  href={`/review/?bid=${b.bid}&criterion=${criteria[0].id}`}
                >
                  Reject the bid or keep it
                </Link>
              </Notice>
            </div>
          ))}
        {related.map(([a, b]) => (
          <div key={a} className="mt-3">
            <Notice tone="warn">
              {a} {nameOf(a)} and {b} {nameOf(b)} may be related, and both are qualified. Consider this before
              approving.
            </Notice>
          </div>
        ))}
        <div className="mt-4 grid gap-6 lg:grid-cols-2">
          <div>
            <h3 className="font-semibold">Qualified ({qualified.length})</h3>
            <ul className="mt-1 space-y-0.5" data-testid="qualified">
              {qualified.map((b) => (
                <li key={b.bid}>
                  {b.bid} {b.name}
                </li>
              ))}
              {!qualified.length && <li className="text-muted">None yet</li>}
            </ul>
          </div>
          <div>
            <h3 className="font-semibold">Not qualified ({rejected.length})</h3>
            <ul className="mt-1 space-y-1.5" data-testid="not-qualified">
              {rejected.map((b) => (
                <li key={b.bid}>
                  {b.bid} {b.name}
                  <Reasons bid={b} />
                </li>
              ))}
              {!rejected.length && <li className="text-muted">None yet</li>}
            </ul>
          </div>
        </div>
      </section>

      <section className="card p-4" aria-labelledby="prices">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="prices" className="text-base font-bold">
            2. Price bids
          </h2>
          {!state.opened && (
            <span className="flex items-center gap-3 print:hidden">
              {can(open) && <span className="text-muted">{can(open)}</span>}
              <button
                className="btn-main"
                data-guide="open"
                disabled={!!can(open)}
                onClick={() => setMessage(act(open))}
              >
                Open {qualified.length} price bids
              </button>
            </span>
          )}
        </div>
        <Prices />
      </section>
      {state.opened && (award.method === "QCBS" ? <QualityResult rules={award} /> : <Comparative />)}
      {!undecided.length && <TimeSaved work={workOf(bundle.tender.id, bundle)} report />}
    </Page>
  );
}

function Reasons({ bid }: { bid: Bid }) {
  const { bundle, state } = useStore();
  const breach = state.integrity[bid.bid]?.decision;
  return (
    <>
      {breach && !breach.accept && (
        <span className="block font-semibold text-fails">
          Rejected for a security breach: {breach.note || breach.reason}
        </span>
      )}
      {bundle.tender.criteria
        .map((c) => ({ c, d: state.decisions[key(bid.bid, c.id)] }))
        .filter((x) => x.d?.outcome === "NOT_MET")
        .map(({ c, d }) => (
          <span key={c.id} className="block text-muted">
            {c.id} {c.name}: {d.note || d.reason}
          </span>
        ))}
      {bundle.tender.award.method === "QCBS" && checksOf(state, bid) === "qualified" && (
        <span className="block text-muted">
          Quality marks: {totalMarks(state.marks![bid.bid])}, below the minimum of {bundle.tender.award.minimum_marks}
        </span>
      )}
    </>
  );
}

function Prices() {
  const { bundle, state, prices } = useStore();
  if (!state.opened)
    return (
      <p className="mt-2 text-muted">
        All {bundle.bids.length} price bids are sealed. No price has been read or loaded.
      </p>
    );
  const sealed = bundle.bids.filter((b) => !state.opened!.includes(b.bid));
  const unread = state.opened.filter((b) => prices[b] === null || prices[b]?.price === null);
  return (
    <div className="mt-2 space-y-3">
      <p>
        {state.opened.length} opened. {sealed.length} stay sealed, and their prices are unknown to everyone, including
        this system.
      </p>
      {unread.length > 0 && (
        <Notice tone="stop">
          <strong>The ranking is not final.</strong> No saved price reading exists for {unread.join(", ")}, because the
          original evaluation did not expect them to qualify. The pipeline would need to read their price bids first.
        </Notice>
      )}
      <details>
        <summary>Sealed bids ({sealed.length})</summary>
        <ul className="mt-1 grid gap-x-4 md:grid-cols-2" data-testid="sealed">
          {sealed.map((b) => (
            <li key={b.bid}>
              {b.bid} {b.name}: <strong>Sealed</strong>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

function Comparative() {
  const { bundle, state, prices, nameOf, act, can } = useStore();
  const { tender } = bundle;
  const loading = state.opened!.some((b) => prices[b] === undefined);
  if (loading) return <p className="text-muted">Opening price bids…</p>;
  const offers: Offer[] = bundle.bids
    .filter((b) => prices[b.bid]?.price && state.opened!.includes(b.bid))
    .map((b) => ({
      bid: b.bid,
      price: prices[b.bid]!.price!,
      category: b.category ?? "large",
      activity: b.activity?.startsWith("manufact") ? "manufacturing" : "trading",
      localContent: b.localContent ?? 0,
    }));
  const declined = (bid: string, p: Preference) => !!state.declines[key(bid, p)];
  const quantity = tender.quantity!;
  const award = allocate(offers, quantity, tender.preferences!, declined);
  if (!award) return <Notice tone="warn">No bidder qualified, so there is nothing to compare.</Notice>;
  const final = Object.values(prices).every((p) => p === undefined || p?.price);
  const of = (bid: string) => offers.find((o) => o.bid === bid)!;
  const { mse, local_content: lc } = tender.preferences!;
  const total = Object.values(award.allocation).reduce((a, b) => a + b, 0);

  const step = (title: string, rule: string, s: PreferenceStep | null, p: Preference, none: string) => (
    <li>
      <h3 className="font-semibold">{title}</h3>
      <p className="text-muted">{rule}</p>
      <Sources items={tender.preferences![p].sources} />
      {!s ? (
        <p>{none}</p>
      ) : !s.eligible.length ? (
        <p>No bidder is eligible at or below {rupees(s.limit)}.</p>
      ) : (
        <>
          <p>
            Eligible up to {rupees(s.limit)}.{" "}
            {p === "local_content" && `Half of the remaining ${count(s.base)} is offered to the lowest first.`}
          </p>
          <table className="grid-table mt-1 max-w-3xl">
            <thead>
              <tr>
                <th>Bidder</th>
                <th>Quoted</th>
                <th>Quantity at the L1 price</th>
                <th className="print:hidden">Match the L1 price?</th>
              </tr>
            </thead>
            <tbody>
              {s.eligible.map((bid) => (
                <tr key={bid}>
                  <td>
                    {bid} {nameOf(bid)}
                  </td>
                  <td>{rupees(of(bid).price)}</td>
                  <td>{s.accepted[bid] ? count(s.accepted[bid]) : declined(bid, p) ? "Declined" : "Not reached"}</td>
                  <td className="print:hidden">
                    <label className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={!declined(bid, p)}
                        disabled={!!can({ type: "decline", bid, preference: p, declined: true })}
                        aria-label={`${bid} agrees to match for the ${p === "mse" ? "small enterprise" : "local supplier"} share`}
                        onChange={(e) => act({ type: "decline", bid, preference: p, declined: !e.target.checked })}
                      />
                      Agrees
                    </label>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </li>
  );

  return (
    <section className="card p-4" aria-labelledby="comparative" data-guide="statement">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="comparative" className="text-base font-bold">
          3. Comparative statement
        </h2>
        <span className="flex gap-2 print:hidden">
          <button
            className="btn"
            onClick={() =>
              download(
                `${tender.id}-comparative-statement.csv`,
                statement(award, offers, quantity, nameOf, final, tender.preferences!),
              )
            }
          >
            Download CSV
          </button>
          <button className="btn" onClick={() => window.print()}>
            Print or save as PDF
          </button>
        </span>
      </div>
      <p className="mt-1 text-muted">
        {tender.number}. {count(quantity)} valves. Prices are per valve, before tax.
      </p>
      <ol className="mt-4 space-y-5">
        <li>
          <h3 className="font-semibold">Lowest price (L1)</h3>
          <p>
            <strong>
              {award.l1.bid} {nameOf(award.l1.bid)}
            </strong>{" "}
            quoted {rupees(award.l1.price)}. Local content {award.l1.localContent}%.
          </p>
          {award.tied.length > 1 && (
            <Notice tone="warn">
              {award.tied.join(" and ")} quoted the same lowest price. The committee must settle the tie.
            </Notice>
          )}
        </li>
        {step(
          "Small enterprise preference",
          `Micro and small manufacturers within ${mse.margin_percent}% of L1 may match its price for ${mse.share_percent}% of the quantity, shared equally.`,
          award.mse,
          "mse",
          "Not needed: L1 is itself a micro or small manufacturer.",
        )}
        {step(
          "Local supplier preference (Make in India)",
          `If L1 is not a Class-I local supplier, those within ${lc.margin_percent}% may match its price for ${lc.share_percent}% of what remains.`,
          award.local,
          "local_content",
          `Not needed: L1 has at least ${lc.class_1_min_percent}% local content.`,
        )}
        <li>
          <h3 className="font-semibold">Recommended order</h3>
          <table className="grid-table mt-1 max-w-3xl" data-testid="allocation">
            <thead>
              <tr>
                <th>Bidder</th>
                <th>Quantity</th>
                <th>Price each</th>
                <th>Value</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(award.allocation)
                .filter(([, q]) => q > 0)
                .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
                .map(([bid, q]) => (
                  <tr key={bid}>
                    <td>
                      {bid} {nameOf(bid)}
                    </td>
                    <td>{count(q)}</td>
                    <td>{rupees(award.l1.price)}</td>
                    <td>{rupees(q * award.l1.price)}</td>
                  </tr>
                ))}
              <tr className="font-bold">
                <td>Total</td>
                <td>{count(total)}</td>
                <td />
                <td>{rupees(total * award.l1.price)}</td>
              </tr>
            </tbody>
          </table>
        </li>
      </ol>
      <h3 className="mt-5 font-semibold">All opened prices</h3>
      <table className="grid-table mt-1">
        <thead>
          <tr>
            <th>Rank</th>
            <th>Bidder</th>
            <th>Price each</th>
            <th>Above L1</th>
            <th>Enterprise</th>
            <th>Local content</th>
          </tr>
        </thead>
        <tbody>
          {award.ranking.map((r) => (
            <tr key={r.bid}>
              <td>L{r.rank}</td>
              <td>
                {r.bid} {nameOf(r.bid)}
              </td>
              <td>{rupees(r.price)}</td>
              <td>{((r.price / award.l1.price - 1) * 100).toFixed(1)}%</td>
              <td className="capitalize">
                {of(r.bid).category === "large" ? "No MSE certificate" : `${of(r.bid).category}, ${of(r.bid).activity}`}
              </td>
              <td>{of(r.bid).localContent}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function statement(
  a: Award,
  offers: Offer[],
  quantity: number,
  name: (b: string) => string,
  final: boolean,
  rules: PreferenceRules,
) {
  const share = (s: PreferenceStep | null, bid: string) => s?.accepted[bid] ?? 0;
  return csv([
    ["Comparative statement", final ? "" : "NOT FINAL: some price bids have not been read"],
    [
      "Rank",
      "Bid",
      "Bidder",
      "Quoted price each",
      "MSE category",
      "Local content %",
      "Small enterprise share",
      "Local supplier share",
      "Final quantity",
      "Order price each",
      "Order value",
    ],
    ...a.ranking.map((r) => {
      const o = offers.find((x) => x.bid === r.bid)!;
      const q = a.allocation[r.bid] ?? 0;
      return [
        `L${r.rank}`,
        r.bid,
        name(r.bid),
        r.price,
        o.category === "large" ? "" : o.category,
        o.localContent,
        share(a.mse, r.bid),
        share(a.local, r.bid),
        q,
        q ? a.l1.price : "",
        q * a.l1.price,
      ];
    }),
    ["Total", "", "", "", "", "", "", "", quantity, "", quantity * a.l1.price],
    ...(
      [
        ["Small enterprise preference", rules.mse.sources],
        ["Local supplier preference", rules.local_content.sources],
      ] as const
    ).flatMap(([name, sources]) =>
      sources.map((s) => [`${name}: source`, s.name + (s.page ? `, PDF page ${s.page}` : ""), s.says]),
    ),
  ]);
}
