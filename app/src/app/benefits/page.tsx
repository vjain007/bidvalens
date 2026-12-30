"use client";

import { useState } from "react";
import { APP, Bars, Figure, HAND, HIGHER, Line, LOWER, Swings } from "@/components/charts";
import { Notice, Page } from "@/components/ui";
import { count, rupees, shortRupees } from "@/lib/format";
import { breakEven, estimate, FIELDS, parse, PRESETS, sensitivity, type Field, type Inputs } from "@/lib/roi";

const typedFrom = (i: Inputs) =>
  Object.fromEntries(Object.entries(i).map(([k, v]) => [k, String(v)])) as Record<Field, string>;
const one = (n: number) => new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 }).format(n);

export default function Benefits() {
  const [typed, setTyped] = useState(() => typedFrom(PRESETS[0].inputs));
  const { inputs, wrong } = parse(typed);
  const chosen = PRESETS.find((p) => (Object.keys(typed) as Field[]).every((f) => p.inputs[f] === inputs[f]));
  return (
    <Page
      title="Time and money saved"
      intro="An estimate of what a buyer could save in a year. Choose the example closest to you, then change any number. The results move as you type."
    >
      <Notice tone="warn">
        <strong>Every number on the left is an illustrative assumption.</strong> None was measured at a real buyer, and
        the prices are placeholders. A trial with real officers would replace them.
      </Notice>
      <div className="grid items-start gap-4 lg:grid-cols-[21rem_1fr]">
        <form className="card space-y-4 p-4" aria-label="Assumptions" onSubmit={(e) => e.preventDefault()}>
          <div role="group" aria-label="Examples">
            <p className="mb-1.5 font-semibold">1. Start from an example</p>
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={p === chosen ? "btn-main" : "btn"}
                  aria-pressed={p === chosen}
                  onClick={() => setTyped(typedFrom(p.inputs))}
                >
                  {p.name}
                </button>
              ))}
            </div>
            {!chosen && <p className="mt-1 text-xs text-muted">You have changed the example.</p>}
          </div>
          <p className="font-semibold">2. Change any assumption</p>
          {FIELDS.map((g) => (
            <fieldset key={g.title}>
              <legend className="mb-1 text-xs font-semibold text-brand">{g.title}</legend>
              <div className="space-y-2">
                {g.fields.map((f) => (
                  <label key={f.id} className="flex items-center justify-between gap-3">
                    <span>
                      {f.label}
                      <span className="block text-xs text-muted">Assumption. {f.help}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1">
                      {f.unit === "₹" && "₹"}
                      <input
                        className={`field w-24 text-right ${wrong.includes(f.id) ? "border-fails" : ""}`}
                        inputMode="decimal"
                        aria-label={`${f.label}, ${g.title.toLowerCase()}`}
                        aria-invalid={wrong.includes(f.id)}
                        value={typed[f.id]}
                        onChange={(e) => setTyped({ ...typed, [f.id]: e.target.value })}
                      />
                      {f.unit === "%" && "%"}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </form>
        {wrong.length ? (
          <Notice tone="stop">
            Type a number of 0 or more, without commas, for:{" "}
            {FIELDS.flatMap((g) => g.fields)
              .filter((f) => wrong.includes(f.id))
              .map((f) => f.label)
              .join(", ")}
            .
          </Notice>
        ) : (
          <Results i={inputs} />
        )}
      </div>
    </Page>
  );
}

function Results({ i }: { i: Inputs }) {
  const r = estimate(i);
  const least = breakEven(i);
  const swings = sensitivity(i);
  const even = Math.abs(r.net) < 1;
  const far = Math.max(10, Math.ceil((Math.max(i.tenders * 1.5, (least ?? 0) * 1.5) + 1) / 10) * 10);
  const net = (tenders: number) => estimate({ ...i, tenders }).net;
  const saved = r.manual - r.assisted;
  const tiles = [
    [
      "Net benefit a year",
      shortRupees(r.net),
      i.tenders > 0
        ? `All tenders together. For each tender: ${shortRupees(r.net / i.tenders)}`
        : "All tenders together",
    ],
    [
      "Return on cost (ROI)",
      r.roi === null ? "No cost" : `${Math.round(r.roi * 100)}%`.replace("-", "−"),
      "Net benefit ÷ yearly cost",
    ],
    ["Cost earned back in", r.payback === null ? "Not reached" : `${one(r.payback)} months`, "Payback time"],
    ["Officer-days freed a year", count(Math.round(r.officerDays)), "At 8 hours a day"],
  ];
  return (
    <div className="space-y-4">
      <section className="card p-4" aria-label="Result">
        <p className="text-lg font-bold" data-testid="verdict">
          {even
            ? "On these assumptions, BidVaLens pays for itself and no more."
            : r.net > 0
              ? `On these assumptions, BidVaLens saves ${shortRupees(r.net)} a year after its cost.`
              : `On these assumptions, BidVaLens costs ${shortRupees(-r.net)} a year more than it saves.`}
        </p>
        <p className="mt-1 text-muted">
          {least === null
            ? "No number of tenders would cover its cost at this price. The price would have to be lower, or the benefit more than time."
            : `It covers its cost from ${count(least)} ${least === 1 ? "tender" : "tenders"} a year. You entered ${one(i.tenders)}.`}
        </p>
        <dl className="mt-4 grid grid-cols-2 gap-4 xl:grid-cols-4">
          {tiles.map(([k, v, note]) => (
            <div key={k} className="flex flex-col">
              <dt className="text-xs text-muted">{k}</dt>
              <dd className="text-xl font-semibold">{v}</dd>
              <dd className="text-xs text-muted">{note}</dd>
            </div>
          ))}
        </dl>
      </section>
      <div className="grid gap-4 xl:grid-cols-2">
        <Figure
          title={
            saved > 0
              ? `Officer time per tender falls from ${one(r.manual)} to ${one(r.assisted)} hours`
              : "Officer time per tender does not fall"
          }
          note="All officers together, including setup."
          table={{
            head: ["Way of checking", "Hours per tender"],
            rows: [
              ["By hand", one(r.manual)],
              ["With BidVaLens", one(r.assisted)],
            ],
          }}
        >
          <Bars
            max={Math.max(r.manual, r.assisted)}
            rows={[
              {
                label: "By hand",
                value: r.manual,
                text: `${one(r.manual)} h`,
                color: HAND,
                tip: `${one(i.bids)} bids × ${one(i.hours)} hours × ${one(i.reviewers)} officers`,
              },
              {
                label: "With BidVaLens",
                value: r.assisted,
                text: `${one(r.assisted)} h`,
                color: APP,
                tip: `${one(i.bids)} bids × ${one(i.minutes)} minutes × ${one(i.reviewers)} officers + ${one(i.setup)} hours of setup`,
              },
            ]}
          />
        </Figure>
        <Figure
          title={`Decisions come ${one(Math.abs(i.daysBefore - i.daysAfter))} days ${i.daysBefore >= i.daysAfter ? "sooner" : "later"}, with every bid checked`}
          note="Days from opening the bids to the comparative statement."
          table={{
            head: ["Way of checking", "Days", "Bids checked in full"],
            rows: [
              ["By hand", one(i.daysBefore), `${one(i.coverage)}%`],
              ["With BidVaLens", one(i.daysAfter), "100%"],
            ],
          }}
        >
          <Bars
            max={Math.max(i.daysBefore, i.daysAfter)}
            rows={[
              {
                label: "By hand",
                value: i.daysBefore,
                text: `${one(i.daysBefore)} days`,
                color: HAND,
                tip: `${one(i.coverage)}% of bids checked in full`,
              },
              {
                label: "With BidVaLens",
                value: i.daysAfter,
                text: `${one(i.daysAfter)} days`,
                color: APP,
                tip: "Every rule checked for every bid",
              },
            ]}
          />
          <p className="mt-3">
            Bids checked in full: <strong>{one(i.coverage)}%</strong> by hand, <strong>100%</strong> with BidVaLens.
            This is not given a money value.
          </p>
        </Figure>
        <Figure
          title={least === null ? "More tenders do not cover the cost" : `It pays from ${count(least)} tenders a year`}
          note="Net benefit a year. Move along the line to see other numbers of tenders."
          table={{
            head: ["Tenders a year", "Net benefit"],
            rows: [0.25, 0.5, 0.75, 1].map((x) => [Math.round(far * x), shortRupees(net(Math.round(far * x)))]),
          }}
        >
          <Line value={net} at={i.tenders} max={far} format={shortRupees} xName="Tenders per year" />
        </Figure>
        <Figure
          title={swings.length ? `“${swings[0].name}” matters most` : "Nothing to compare"}
          note="Net benefit if one assumption is 30% lower or higher. Point at a bar for the amounts. A trial should measure the longest bars first."
          legend={[
            ["30% lower", LOWER],
            ["30% higher", HIGHER],
          ]}
          table={{
            head: ["Assumption", "30% lower", "30% higher"],
            rows: swings.map((s) => [s.name, shortRupees(s.low), shortRupees(s.high)]),
          }}
        >
          <Swings rows={swings} centre={r.net} format={shortRupees} />
        </Figure>
      </div>
      <section className="card p-4">
        <details>
          <summary className="font-bold">How each result is worked out</summary>
          <table className="grid-table mt-2" data-testid="sums">
            <tbody>
              {[
                [
                  "Officer cost saved",
                  `(${one(r.manual)} − ${one(r.assisted)}) hours × ${rupees(i.rate)} × ${one(i.tenders)} tenders`,
                  rupees(r.time),
                ],
                [
                  "Benefit of less delay",
                  `(${one(i.daysBefore)} − ${one(i.daysAfter)}) days × ${rupees(i.delay)} × ${one(i.tenders)} tenders`,
                  rupees(r.delay),
                ],
                [
                  "Yearly cost",
                  `The larger of ${rupees(i.price)} × ${one(i.tenders)} tenders and ${rupees(i.minimum)}`,
                  rupees(r.cost),
                ],
                ["Net benefit", "Officer cost saved + benefit of less delay − yearly cost", rupees(r.net)],
                ["Payback", "12 months × yearly cost ÷ yearly benefit", tiles[2][1]],
                [
                  "Officer-days freed",
                  `(${one(r.manual)} − ${one(r.assisted)}) hours × ${one(i.tenders)} tenders ÷ 8`,
                  one(r.officerDays),
                ],
              ].map(([k, how, v]) => (
                <tr key={k}>
                  <td className="font-semibold">{k}</td>
                  <td className="text-muted">{how}</td>
                  <td className="text-right font-semibold">{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
        <h3 className="mt-4 font-bold">Read these results with care</h3>
        <ul className="mt-1 list-inside list-disc space-y-0.5">
          <li>Freed hours are time for other work. They become cash only if spending falls.</li>
          <li>The time per bid with BidVaLens is a guess until officers are timed using it.</li>
          <li>Faster decisions assume bidders take as long to reply as they do now.</li>
        </ul>
      </section>
    </div>
  );
}
