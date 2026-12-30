"use client";

import { useEffect, useState } from "react";
import { Notice } from "@/components/ui";
import { csv, day, download, moment, rupees } from "@/lib/format";
import { lowBids } from "@/lib/guide";
import { ACCEPT_REASONS, checksOf, priceLetter, REJECT_REASONS, totalMarks } from "@/lib/logic";
import { rankQuality, type QualityOffer } from "@/lib/qcbs";
import { Sources } from "@/components/sources";
import { whoIs } from "@/lib/access";
import { useStore } from "@/lib/store";
import type { Explanation, QualityRules } from "@/lib/types";

/** Opened offers with their marks, and which of them the committee has rejected for a low price. */
export function useOffers(rules: QualityRules) {
  const { bundle, state, prices } = useStore();
  const offers: QualityOffer[] = (state.opened ?? [])
    .filter((bid) => prices[bid]?.price)
    .map((bid) => ({ bid, marks: totalMarks(state.marks![bid]), price: prices[bid]!.price! }));
  const low = lowBids(bundle, state, prices);
  const rejected = low.filter((bid) => state.lowPrice[bid]?.decision?.accept === false);
  const pending = low.filter((bid) => !state.lowPrice[bid]?.decision);
  const ranking = rankQuality(
    offers.filter((o) => !rejected.includes(o.bid)),
    rules,
  );
  return { offers, low, rejected, pending, ranking };
}

/** One line explaining why a price was flagged. */
export function lowSum(price: number, estimate: number, percent: number) {
  const below = ((1 - price / estimate) * 100).toFixed(1);
  return `Estimate ${rupees(estimate)}. ${percent}% below it is ${rupees((estimate * (100 - percent)) / 100)}. This price, ${rupees(price)}, is ${below}% below.`;
}

export function QualityResult({ rules }: { rules: QualityRules }) {
  const { state, prices } = useStore();
  const { offers, low, rejected, pending, ranking } = useOffers(rules);
  if (state.opened!.some((b) => prices[b] === undefined)) return <p className="text-muted">Opening price bids…</p>;
  if (!offers.length) return <Notice tone="warn">No bidder qualified, so there is nothing to compare.</Notice>;
  return (
    <>
      <section className="card p-4" aria-labelledby="low" data-guide="low">
        <h2 id="low" className="text-base font-bold">
          3. Low price check
        </h2>
        <p className="mt-1 text-muted">
          A price more than {rules.low_price.below_estimate_percent}% below the estimate must be explained by the
          bidder. The committee then decides. No price is rejected automatically.
        </p>
        {!low.length && <p className="mt-2">No price is that low.</p>}
        {low.map((bid) => (
          <LowPriceCase key={bid} bid={bid} rules={rules} />
        ))}
      </section>
      <Statement rules={rules} {...{ offers, rejected, pending, ranking }} />
    </>
  );
}

function LowPriceCase({ bid, rules }: { bid: string; rules: QualityRules }) {
  const { bundle, state, prices, nameOf, act, can, dataUrl, loadExplanation } = useStore();
  const who = bundle.bids.find((b) => b.bid === bid)!;
  const price = prices[bid]!.price!;
  const p = state.lowPrice[bid];
  const [answer, setAnswer] = useState<Explanation | null>(null);
  const [changing, setChanging] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const replied = !!p?.replied;
  useEffect(() => {
    if (replied) loadExplanation(bid).then(setAnswer, () => setMessage("The explanation could not be loaded."));
    // loadExplanation is a fresh function on every render; the bid and the reply decide what to load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replied, bid]);
  const letter = priceLetter(bundle.tender, who, price, rules.low_price.reply_days, state.now);
  const askNow = { type: "ask_price", bid, letter } as const;
  const replyNow = { type: "price_reply", bid } as const;
  const blocked = can({ type: "decide_price", bid, accept: true, reason: "x" });
  return (
    <div className="mt-3 space-y-3">
      <Notice tone="warn">
        <strong>
          {bid} {nameOf(bid)} has an unusually low price.
        </strong>
        <span className="block">
          {lowSum(price, bundle.tender.estimated_value, rules.low_price.below_estimate_percent)}
        </span>
      </Notice>
      {!p && (
        <>
          <details open>
            <summary className="font-semibold">Letter to the bidder</summary>
            <p className="mt-2 max-w-3xl whitespace-pre-wrap border-l-2 border-line pl-3">{letter}</p>
          </details>
          <button className="btn-main" disabled={!!can(askNow)} onClick={() => setMessage(act(askNow))}>
            Send the request
          </button>
          {can(askNow) && <p className="text-muted">{can(askNow)}</p>}
        </>
      )}
      {p && !p.replied && (
        <>
          <p>Request sent on {day(p.askedAt)}.</p>
          <button className="btn-main" disabled={!!can(replyNow)} onClick={() => setMessage(act(replyNow))}>
            Simulate the bidder&apos;s explanation
          </button>
        </>
      )}
      {answer && (
        <div className="grid gap-x-8 gap-y-4 lg:grid-cols-2" data-testid="explanation">
          <div>
            <h3 className="font-semibold">Its costs against the estimate</h3>
            <table className="grid-table mt-1">
              <thead>
                <tr>
                  <th>Part of the price</th>
                  <th className="!text-right">Estimate</th>
                  <th className="!text-right">Bidder</th>
                </tr>
              </thead>
              <tbody>
                {answer.costs.map(([part, estimate, ours]) => (
                  <tr key={part}>
                    <td>{part}</td>
                    <td className="text-right">{rupees(estimate)}</td>
                    <td className="text-right">{rupees(ours)}</td>
                  </tr>
                ))}
                <tr className="font-bold">
                  <td>Total before tax</td>
                  <td className="text-right">{rupees(answer.costs.reduce((n, c) => n + c[1], 0))}</td>
                  <td className="text-right">{rupees(answer.costs.reduce((n, c) => n + c[2], 0))}</td>
                </tr>
              </tbody>
            </table>
            <a
              className="mt-2 inline-block text-brand underline"
              href={dataUrl(`explanations/${bid}.pdf`)}
              target="_blank"
              rel="noreferrer"
            >
              Open the bidder&apos;s letter
            </a>
          </div>
          <div className="space-y-3">
            <div>
              <h3 className="font-semibold">In its favour</h3>
              <ul className="list-inside list-disc">
                {answer.for.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="font-semibold">Reasons for doubt</h3>
              <ul className="list-inside list-disc">
                {answer.against.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
            {p.decision && !changing ? (
              <div data-testid="price-decision">
                <p>
                  <strong className={p.decision.accept ? "text-meets" : "text-fails"}>
                    Price {p.decision.accept ? "accepted" : "rejected"}.
                  </strong>{" "}
                  {p.decision.reason}
                  {p.decision.note && `. ${p.decision.note}`}
                  <span className="block text-xs text-muted">
                    {whoIs(p.decision.by)}, {moment(p.decision.at)}
                    {p.earlier.length > 0 && `. Decided ${p.earlier.length + 1} times; all are in the log`}
                  </span>
                </p>
                <button
                  className="btn mt-2 print:hidden"
                  disabled={!!blocked}
                  title={blocked ?? undefined}
                  onClick={() => setChanging(true)}
                >
                  Change the decision
                </button>
              </div>
            ) : blocked ? (
              <p className="text-muted">{blocked}</p>
            ) : (
              <DecidePrice
                onSave={(accept, reason, note) => {
                  const error = act({ type: "decide_price", bid, accept, reason, note });
                  setMessage(error);
                  if (!error) setChanging(false);
                }}
              />
            )}
          </div>
        </div>
      )}
      {message && (
        <p role="alert" className="text-fails">
          {message}
        </p>
      )}
    </div>
  );
}

function DecidePrice({ onSave }: { onSave: (accept: boolean, reason: string, note: string) => void }) {
  const [accept, setAccept] = useState<boolean | null>(null);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  return (
    <form
      className="space-y-3 border-t border-line pt-3"
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (accept !== null && reason) onSave(accept, reason, note.trim());
      }}
    >
      <fieldset>
        <legend className="mb-1 font-semibold">What does the committee decide?</legend>
        {[true, false].map((x) => (
          <label key={String(x)} className="mr-4 inline-flex items-center gap-1.5">
            <input
              type="radio"
              name="price"
              checked={accept === x}
              onChange={() => {
                setAccept(x);
                setReason("");
              }}
            />
            {x ? "Accept the price" : "Reject the bid"}
          </label>
        ))}
      </fieldset>
      <label className="block">
        Reason (required)
        <select
          className="field mt-1 w-full"
          value={reason}
          disabled={accept === null}
          onChange={(e) => setReason(e.target.value)}
        >
          <option value="">Choose a reason</option>
          {(accept ? ACCEPT_REASONS : REJECT_REASONS).map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </label>
      <label className="block">
        Note (optional)
        <input className="field mt-1 w-full" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      {tried && (accept === null || !reason) && (
        <p role="alert" className="text-fails">
          {accept === null ? "Choose to accept or reject." : "Choose a reason before saving."}
        </p>
      )}
      <button className="btn-main">Save decision</button>
    </form>
  );
}

function Statement({
  rules,
  offers,
  rejected,
  pending,
  ranking,
}: { rules: QualityRules } & Omit<ReturnType<typeof useOffers>, "low">) {
  const { bundle, state, nameOf } = useStore();
  const { tender } = bundle;
  const best = Math.max(...ranking.map((r) => r.marks));
  const lowest = Math.min(...ranking.map((r) => r.price));
  const first = ranking[0];
  const wasFirst = rankQuality(offers, rules)[0];
  const { technical_weight: tw, price_weight: pw } = rules;
  const unread = state.opened!.filter((bid) => !offers.some((o) => o.bid === bid));
  const out = bundle.bids
    .filter((b) => !state.opened!.includes(b.bid))
    .map((b) => ({
      bid: b.bid,
      why:
        checksOf(state, b) === "qualified"
          ? `${totalMarks(state.marks![b.bid])} marks, below the minimum of ${rules.minimum_marks}. Price sealed`
          : "Did not pass the checks. Price sealed",
    }))
    .concat(rejected.map((bid) => ({ bid, why: `Low price rejected: ${state.lowPrice[bid].decision!.reason}` })));

  const table = [
    ["Comparative statement", pending.length || unread.length ? "PROVISIONAL" : "Final"],
    [`Combined score = technical score x ${tw}% + price score x ${pw}%`],
    ["Rank", "Bid", "Bidder", "Marks", "Technical score", "Price before tax", "Price score", "Combined score"],
    ...ranking.map((r, i) => [`H-${i + 1}`, r.bid, nameOf(r.bid), r.marks, r.technical, r.price, r.cost, r.combined]),
    ...out.map((x) => ["Not ranked", x.bid, nameOf(x.bid), x.why]),
    ...rules.preferences.map((x) => [x.name, x.note, ...x.sources.map((s) => `${s.name}, PDF page ${s.page}`)]),
    ...Object.entries(state.lowPrice).map(([bid, p]) => [
      "Low price check",
      bid,
      nameOf(bid),
      lowSum(offers.find((o) => o.bid === bid)!.price, tender.estimated_value, rules.low_price.below_estimate_percent),
      p.decision ? `${p.decision.accept ? "Accepted" : "Rejected"}: ${p.decision.reason}` : "Not decided",
    ]),
  ];

  return (
    <section className="card p-4" aria-labelledby="comparative" data-guide="statement">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="comparative" className="text-base font-bold">
          4. Comparative statement{" "}
          {pending.length > 0 && (
            <span className="rounded bg-review-soft px-2 py-0.5 text-sm text-review">Provisional</span>
          )}
        </h2>
        <span className="flex gap-2 print:hidden">
          <button className="btn" onClick={() => download(`${tender.id}-comparative-statement.csv`, csv(table))}>
            Download CSV
          </button>
          <button className="btn" onClick={() => window.print()}>
            Print or save as PDF
          </button>
        </span>
      </div>
      <p className="mt-1 text-muted">
        {tender.number}. Prices are for the whole job, before tax. The same tax applies to every bidder.
      </p>
      {pending.length > 0 && (
        <div className="mt-3">
          <Notice tone="warn">
            This order may change. It is not final until the committee decides on the low price of {pending.join(", ")}.
          </Notice>
        </div>
      )}
      {unread.length > 0 && (
        <div className="mt-3">
          <Notice tone="stop">
            <strong>The ranking is not final.</strong> {unread.join(", ")} was not expected to qualify, so its price has
            not been read, and it is left out below.
          </Notice>
        </div>
      )}
      {first ? (
        <>
          <p className="mt-3 text-base" data-testid="winner">
            <strong>
              {first.bid} {nameOf(first.bid)}
            </strong>{" "}
            {pending.length ? "is first for now" : "ranks first (H-1) and is recommended"}, with {first.combined}{" "}
            points.
          </p>
          {wasFirst.bid !== first.bid && (
            <p>
              Before the low price was rejected, {wasFirst.bid} {nameOf(wasFirst.bid)} was first. The scores were worked
              out again without it.
            </p>
          )}
          <ol className="mt-3 list-inside list-decimal">
            <li>Technical score = marks ÷ the highest marks ({best}) × 100</li>
            <li>Price score = the lowest price ({rupees(lowest)}) ÷ this price × 100</li>
            <li>
              Combined score = technical score × {tw}% + price score × {pw}%. In a tie, the higher technical score ranks
              first.
            </li>
          </ol>
          <div className="mt-3 overflow-x-auto">
            <table className="grid-table" data-testid="ranking">
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Bidder</th>
                  <th>Marks</th>
                  <th>Technical score</th>
                  <th>Price</th>
                  <th>Price score</th>
                  <th>Combined score</th>
                </tr>
              </thead>
              <tbody>
                {ranking.map((r, i) => (
                  <tr key={r.bid}>
                    <td className="font-semibold">H-{i + 1}</td>
                    <td>
                      {r.bid} {nameOf(r.bid)}
                    </td>
                    <td>{r.marks}</td>
                    <td>
                      <strong>{r.technical.toFixed(2)}</strong>
                      <span className="block text-xs text-muted">
                        {r.marks} ÷ {best} × 100
                      </span>
                    </td>
                    <td>{rupees(r.price)}</td>
                    <td>
                      <strong>{r.cost.toFixed(2)}</strong>
                      <span className="block text-xs text-muted">
                        {rupees(lowest)} ÷ {rupees(r.price)} × 100
                      </span>
                    </td>
                    <td>
                      <strong>{r.combined.toFixed(2)}</strong>
                      <span className="block text-xs text-muted">
                        {r.technical.toFixed(2)} × {tw}% + {r.cost.toFixed(2)} × {pw}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <div className="mt-3">
          <Notice tone="warn">No bid is left to rank.</Notice>
        </div>
      )}
      <div className="mt-5 grid gap-6 lg:grid-cols-2">
        <div>
          <h3 className="font-semibold">Not ranked</h3>
          <ul className="mt-1 space-y-1" data-testid="not-ranked">
            {out.map((x) => (
              <li key={x.bid}>
                {x.bid} {nameOf(x.bid)}: <span className="text-muted">{x.why}</span>
              </li>
            ))}
            {!out.length && <li className="text-muted">None</li>}
          </ul>
        </div>
        <div>
          <h3 className="font-semibold">Price preferences</h3>
          <ul className="mt-1 space-y-1">
            {rules.preferences.map((x) => (
              <li key={x.name}>
                {x.name}: <span className="text-muted">{x.note}</span>
                <Sources items={x.sources} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
