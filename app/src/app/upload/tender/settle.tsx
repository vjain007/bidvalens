"use client";

import { useState } from "react";
import { Notice } from "@/components/ui";
import { whoIs } from "@/lib/access";
import {
  amount,
  draftPriceLetter,
  priced,
  rupees,
  when,
  type PriceTotals,
  type PriceUnit,
  type TenderRule,
} from "@/lib/upload";
import type { StepProps } from "./page";

type Props = Pick<StepProps, "project" | "decide" | "working" | "role"> & {
  found: Record<string, PriceTotals>;
  rule: TenderRule | null;
};

/** After the prices are open: one valid price for each bidder, then the result. The chair decides both. */
export function Settle(props: Props) {
  const { project } = props;
  const { settled, result } = priced(project.log);
  const [again, setAgain] = useState<string | null>(null);
  const ready = project.qualified.every((b) => settled[b]);
  return (
    <>
      <section className="card p-4" aria-labelledby="settle">
        <h2 id="settle" className="text-base font-bold">
          3. Agree one price for each bidder
        </h2>
        <p className="mt-1 text-muted">Only valid prices are compared, so each one is settled first.</p>
        <div className="mt-3 space-y-4">
          {project.qualified.map((b) => {
            const s = settled[b];
            return s && again !== b ? (
              <div key={b} className="flex flex-wrap items-baseline justify-between gap-2 border-t border-line pt-3">
                <p>
                  <strong>{b}</strong>:{" "}
                  <span className={s.accepted ? "font-semibold text-meets" : "font-semibold text-fails"}>
                    {s.accepted ? amount(s.value!, s.unit!) : "Bid rejected"}
                  </span>
                  <span className="block text-muted">
                    {s.reason}. {whoIs(s.by ?? "chair")}, {when(s.at)}
                  </span>
                </p>
                {!result && props.role === "chair" && (
                  <button className="btn print:hidden" onClick={() => setAgain(b)}>
                    Change
                  </button>
                )}
              </div>
            ) : (
              <One key={b} {...props} bidder={b} done={() => setAgain(null)} />
            );
          })}
        </div>
      </section>
      <Result {...props} ready={ready} />
    </>
  );
}

const REASONS = {
  agree: ["The totals in the file agree"],
  use: [
    "The bidder accepted this total in writing",
    "The tender's rule makes this total count",
    "The difference is tax, and this total is the one the tender asks for",
    "Read from the price file by the chair",
  ],
  reject: ["The bidder did not accept the corrected total", "The tender's rules do not allow this price bid"],
};

function One({
  project,
  decide,
  working,
  role,
  found,
  rule,
  bidder,
  done,
}: Props & { bidder: string; done: () => void }) {
  const files = project.files.filter((f) => f.role === "price" && f.bidder === bidder);
  const checks = files.map((f) => found[f.id]).filter(Boolean);
  const agreed = checks.length === 1 && files.length === 1 && checks[0].agree === true;
  const gap = checks.find((c) => c.gap)?.gap;
  const totals = checks
    .flatMap((c) => c.totals)
    .filter((t, i, all) => all.findIndex((x) => rupees(x.value, x.unit) === rupees(t.value, t.unit)) === i);
  const [choice, setChoice] = useState(agreed ? "0" : "");
  const [value, setValue] = useState("");
  const [unit, setUnit] = useState<PriceUnit>("crore");
  const [reason, setReason] = useState(agreed ? REASONS.agree[0] : "");
  const [copied, setCopied] = useState(false);
  const locked = working || role !== "chair";
  const best = totals.find((t) => t.adds_up);
  const letter = gap && best ? draftPriceLetter(project, bidder, totals, best, rule) : "";
  const picked = choice === "other" ? { value: Number(value), unit } : totals[Number(choice)];
  const ready = reason && choice && (choice === "reject" || picked?.value > 0);
  const pick = (to: string) => {
    setChoice(to);
    setReason("");
  };
  const tenderFile = rule && project.files.find((f) => f.id === rule.file);

  return (
    <fieldset className="space-y-3 border-t border-line pt-3" disabled={locked} aria-label={`Price of ${bidder}`}>
      <h3 className="font-semibold">{bidder}</h3>
      {gap && (
        <Notice tone="warn">
          <strong>
            {best?.worked_out
              ? `This bidder's total is ${amount(gap.value, gap.unit)} away from its own quantities and unit rates.`
              : `This bidder wrote two totals, ${amount(gap.value, gap.unit)} apart.`}
          </strong>{" "}
          {gap.same_as && (
            <>That is exactly the amount of “{gap.same_as}”, so the lower total probably leaves that part out. </>
          )}
          {best && (
            <>
              {amount(best.value, best.unit)} is{" "}
              {best.worked_out
                ? "what quantity times unit rate comes to."
                : "the total that matches the file's own subtotals."}
            </>
          )}
        </Notice>
      )}
      {gap && (
        <div>
          <p className="font-semibold">What the tender says</p>
          {rule ? (
            <blockquote className="mt-1 border-l-4 border-brand pl-3">
              {rule.quote}{" "}
              <a
                className="text-brand underline"
                href={`/api/projects/${project.id}/files/${rule.file}/original${tenderFile?.name.toLowerCase().endsWith(".pdf") ? `#page=${rule.page}` : ""}`}
                target="_blank"
                rel="noreferrer"
              >
                {tenderFile?.name}, page {rule.page}
              </a>
            </blockquote>
          ) : (
            <p className="text-muted">
              No rule for this was found in the tender files you added. Look for “price discrepancy” in the full tender.
            </p>
          )}
        </div>
      )}
      {letter && (
        <details>
          <summary className="cursor-pointer font-semibold text-brand">
            A letter asking the bidder to accept the corrected total
          </summary>
          <textarea
            className="field mt-2 w-full"
            rows={12}
            readOnly
            value={letter}
            aria-label="Letter about the price"
          />
          <button
            type="button"
            className="btn mt-2"
            onClick={() => navigator.clipboard.writeText(letter).then(() => setCopied(true))}
          >
            {copied ? "Copied" : "Copy the letter"}
          </button>
          <p className="mt-1 text-muted">
            BidVaLens does not send this one. In this test, act as the bidder and choose the answer below.
          </p>
        </details>
      )}
      {files.length > 1 && <p className="text-muted">There are {files.length} price files. Check how they add up.</p>}
      <div className="space-y-1.5" role="radiogroup" aria-label="Which price counts?">
        <p className="font-semibold">Which price counts?</p>
        {totals.map((t, i) => (
          <label key={i} className="block">
            <input
              type="radio"
              name={`price-${bidder}`}
              checked={choice === String(i)}
              onChange={() => {
                pick(String(i));
                if (agreed) setReason(REASONS.agree[0]);
              }}
            />{" "}
            {amount(t.value, t.unit)}{" "}
            <span className="text-muted">
              {t.label}
              {t.adds_up && gap && !t.worked_out ? ". Matches its subtotals" : ""}
            </span>
          </label>
        ))}
        <label className="block">
          <input type="radio" name={`price-${bidder}`} checked={choice === "other"} onChange={() => pick("other")} />{" "}
          {totals.length ? "Another amount" : "Type the amount from the price file"}
        </label>
        {choice === "other" && (
          <span className="ml-6 flex gap-2">
            <input
              className="field w-40"
              type="number"
              min="0"
              step="any"
              aria-label="Amount"
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
            <select
              className="field"
              aria-label="Unit"
              value={unit}
              onChange={(e) => setUnit(e.target.value as PriceUnit)}
            >
              <option value="crore">crore</option>
              <option value="lakh">lakh</option>
              <option value="">full amount, no unit</option>
            </select>
          </span>
        )}
        <label className="block">
          <input type="radio" name={`price-${bidder}`} checked={choice === "reject"} onChange={() => pick("reject")} />{" "}
          None. Reject this bid
        </label>
      </div>
      {choice && (
        <label className="block max-w-xl font-semibold">
          Reason
          <select
            className="field mt-1 block w-full font-normal"
            aria-label="Reason for this price"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          >
            <option value="">Choose a reason</option>
            {(choice === "reject" ? REASONS.reject : agreed && choice !== "other" ? REASONS.agree : REASONS.use).map(
              (r) => (
                <option key={r}>{r}</option>
              ),
            )}
          </select>
        </label>
      )}
      <button
        type="button"
        className="btn-main"
        disabled={!ready}
        onClick={async () => {
          const body =
            choice === "reject"
              ? { bidder, accepted: false, reason }
              : { bidder, accepted: true, value: picked.value, unit: picked.unit, reason };
          if (await decide("settle_price", body)) done();
        }}
      >
        {choice === "reject" ? "Reject this bid" : "Use this price"}
      </button>
      {role !== "chair" && <p className="text-muted">Only the committee chair can settle prices.</p>}
    </fieldset>
  );
}

function Result({ project, decide, working, role, ready }: Props & { ready: boolean }) {
  const { settled, result } = priced(project.log);
  const byMarks = !!project.scoring?.groups.length;
  const list = project.qualified
    .flatMap((b) => {
      const s = settled[b];
      return s?.accepted ? [{ b, s, sum: rupees(s.value!, s.unit!) }] : [];
    })
    .sort((x, y) => x.sum - y.sum);
  const tied = list.length > 1 && list[0].sum === list[1].sum;
  const [chosen, setChosen] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  // With marks or equal prices, the price alone does not decide, so nothing is chosen in advance
  const pick = chosen ?? (list.length ? (byMarks || tied ? "" : list[0].b) : "none");
  const needsReason = pick === "none" || byMarks || list.find((x) => x.b === pick)?.sum !== list[0]?.sum;
  return (
    <section className="card p-4" aria-labelledby="result">
      <h2 id="result" className="text-base font-bold">
        4. Result
      </h2>
      {!ready ? (
        <p className="mt-1 text-muted">Settle every price first. Then the lowest valid price is shown here.</p>
      ) : (
        <div className="mt-2 space-y-3">
          {list.length > 0 && (
            <table className="grid-table" data-testid="ranking">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Bidder</th>
                  <th>Price</th>
                </tr>
              </thead>
              <tbody>
                {list.map(({ b, s, sum }) => (
                  <tr key={b}>
                    <td className="font-semibold">
                      {sum === list[0].sum ? "Lowest price (L1)" : `L${list.findIndex((x) => x.sum === sum) + 1}`}
                    </td>
                    <td>{b}</td>
                    <td>{amount(s.value!, s.unit!)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {result ? (
            <Notice>
              <strong data-testid="result">
                {result.bidder ? `Recommended for award: ${result.bidder}` : "No bidder is recommended"}
              </strong>
              {result.bidder && `, at ${amount(settled[result.bidder].value!, settled[result.bidder].unit!)}`}.
              {result.reason && ` ${result.reason}.`}
              <span className="block text-muted">
                Recorded by {whoIs(result.by ?? "chair")}, {when(result.at)}. The buyer&apos;s approving authority signs
                the contract.
              </span>
            </Notice>
          ) : (
            <>
              <p>
                {byMarks
                  ? "This tender also gives marks for quality, so the lowest price may not win. Use the tender's own formula."
                  : "The lowest valid price normally wins. Check first whether the tender gives small or local firms a preference, because BidVaLens does not work that out for uploaded tenders."}
              </p>
              <fieldset disabled={working || role !== "chair"} className="space-y-3">
                <div className="flex flex-wrap items-end gap-3">
                  <label className="font-semibold">
                    Recommend for award
                    <select
                      className="field mt-1 block font-normal"
                      value={pick}
                      onChange={(e) => setChosen(e.target.value)}
                    >
                      <option value="">Choose</option>
                      {list.map(({ b }) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                      <option value="none">Nobody</option>
                    </select>
                  </label>
                  <label className="min-w-72 flex-1 font-semibold">
                    Reason {needsReason ? "(required)" : "(optional)"}
                    <input
                      className="field mt-1 block w-full font-normal"
                      value={reason}
                      maxLength={500}
                      onChange={(e) => setReason(e.target.value)}
                    />
                  </label>
                  <button
                    type="button"
                    className="btn-main"
                    disabled={!pick || (needsReason && !reason.trim())}
                    onClick={() => decide("award", { bidder: pick === "none" ? null : pick, reason })}
                  >
                    Record the result
                  </button>
                </div>
              </fieldset>
              <p className="text-muted">
                {role === "chair"
                  ? "This is final and closes the tender."
                  : "Only the committee chair can record this."}
              </p>
            </>
          )}
        </div>
      )}
    </section>
  );
}
