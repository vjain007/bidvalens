"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Bar, Notice, Page, StatusChip } from "@/components/ui";
import { STATUS_LABEL } from "@/lib/format";
import { docUrl, percent, reached, wrong, type Pair, type Quality } from "@/lib/quality";
import { useStore } from "@/lib/store";
import type { Status } from "@/lib/types";

const LEVEL = { high: "Very sure", medium: "Fairly sure", low: "Unsure, so a person decides" };
const STATUSES: Status[] = ["PASS", "FAIL", "MISSING", "NEEDS_REVIEW"];

export default function Accuracy() {
  const [q, setQ] = useState<Quality | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    fetch("/data/quality.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error())))
      .then(setQ, () => setFailed(true));
  }, []);
  if (failed) return <p>The accuracy results could not be loaded. Reload the page to try again.</p>;
  if (!q) return <p className="text-muted">Loading the results…</p>;
  return <Results q={q} />;
}

function Results({ q }: { q: Quality }) {
  const { tenders } = useStore();
  const valves = tenders.find((t) => t.id === "T1")!;
  const { ai } = q;
  const tiles = [
    [percent(ai.right, ai.decided), "right when it decided", `${ai.right} of ${ai.decided} checks`],
    [String(ai.false_passes), "bidders wrongly passed", `out of ${ai.passes} passes given`],
    [percent(ai.review, ai.findings), "left to a person", `${ai.review} of ${ai.findings} checks it was unsure about`],
    [
      percent(ai.cited_right, ai.cited),
      "of its evidence on the right page",
      `${ai.cited_right} of ${ai.cited} checks with evidence`,
    ],
  ];
  return (
    <Page
      title="How accurate is the AI?"
      intro={`We wrote ${q.bids} bids whose right answers we know, let the AI (${q.model}) read them once with every setting fixed beforehand, and marked its work with a separate program. This is that first run, mistakes included.`}
    >
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map(([value, what, detail]) => (
          <div key={what} className="card flex flex-col p-4">
            <dt className="order-2 font-semibold">{what}</dt>
            <dd className="order-1 text-3xl font-bold" data-testid="tile">
              {value}
            </dd>
            <dd className="order-3 text-xs text-muted">{detail}</dd>
          </div>
        ))}
      </dl>
      <Notice tone="warn">
        <strong>This does not predict accuracy on real bids.</strong> These bids are invented and share a few layouts.
        Real ones vary far more. A buyer should test on its own past tenders before relying on it.
      </Notice>

      <section className="card p-4" aria-labelledby="mistakes">
        <h2 id="mistakes" className="text-base font-bold">
          The {q.mistakes.length} mistakes
        </h2>
        <p className="mt-1 text-muted">
          All {q.mistakes.length} treated a good bidder too harshly. None let a bad one through, and an officer would
          still have had to agree before anyone was rejected.
        </p>
        <ul className="mt-3 grid gap-3 lg:grid-cols-3">
          {q.mistakes.map((m) => (
            <li
              key={m.bid + m.criterion}
              className="flex flex-col rounded border border-line p-3"
              data-testid="mistake"
            >
              <h3 className="font-semibold">
                {m.bid} {valves.bundle.bids.find((b) => b.bid === m.bid)?.name}
                <span className="block font-normal text-muted">
                  {q.criteria.find((c) => c.id === m.criterion)?.name}
                </span>
              </h3>
              <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
                AI said <StatusChip status={m.said} /> Right answer <StatusChip status={m.correct} />
              </p>
              <p className="mt-2">
                It read: <q className="font-semibold">{m.read}</q>
              </p>
              <p className="mt-1">{m.cause}</p>
              <p className="mt-auto pt-2">
                <a
                  className="font-semibold text-brand underline"
                  href={`/data/T1/bids/${m.bid}/${m.file}#page=${m.page}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  See this document
                </a>
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-3">
          <strong>Then we fixed them.</strong> All three were faults in our code, not in the AI&apos;s reading. The same
          bids now give {q.after_fixes.right} of {q.after_fixes.decided} right, and those are the results you see in the
          demo. That is not a test score, because we had already seen the mistakes.
        </p>
      </section>

      <Compare
        title="Is the AI worth it?"
        intro={`We gave the same bids to a simple program that only searches for patterns, with no AI. Both were right almost every time they decided. The difference is the work left over: the simple program left ${q.simple.review} checks to a person, the AI ${ai.review}. We knew the layouts when we wrote the simple program, so real documents would probably be harder for it.`}
        head="Rule"
        rows={[
          ...q.criteria.map((c) => ({ ...c, name: `${c.id} ${c.name}` })),
          { name: "All rules", ai, simple: q.simple },
        ]}
        note={`Our target is ${percent(q.target, 1)} for each rule. ${q.criteria.filter((c) => !reached(c.ai, q.target)).length} rules missed it in this run: ${q.criteria
          .filter((c) => !reached(c.ai, q.target))
          .map((c) => `${c.name.toLowerCase()} (${percent(c.ai.right, c.ai.decided)})`)
          .join(" and ")}.`}
      />

      <Compare
        title="Where does it struggle?"
        intro="We hid difficult cases among the bids on purpose. Each row covers every check on those bids. The groups are small, so read them as clues, not as rates."
        head="Difficult case"
        rows={q.cases.map((c) => ({ ...c, name: `${c.name} (${c.bids} ${c.bids === 1 ? "bid" : "bids"})` }))}
        note="Poor scans are the weak spot. There the simple program asked for help, while the AI sometimes decided and was wrong."
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-4" aria-labelledby="sure">
          <h2 id="sure" className="text-base font-bold">
            Does it know when it is unsure?
          </h2>
          <ul className="mt-3 space-y-3">
            {q.confidence.map((c) => (
              <li key={c.level}>
                <p className="mb-1 flex justify-between gap-3">
                  <span>{LEVEL[c.level]}</span>
                  <strong>
                    {c.right} of {c.total} right
                  </strong>
                </p>
                <Bar value={c.right} total={c.total} label={LEVEL[c.level]} />
              </li>
            ))}
          </ul>
          <p className="mt-3 text-muted">
            Mostly. Its unsure guesses were wrong far more often, so asking a person there is right. But two of the
            three mistakes were made when it was very sure.
          </p>
        </section>
        <section className="card p-4" aria-labelledby="other">
          <h2 id="other" className="text-base font-bold">
            Other tests
          </h2>
          <ul className="mt-2 list-disc space-y-2 pl-5">
            <li>
              <strong>Energy audit tender:</strong> {q.energy.right} of {q.energy.decided} right on the first run. Only{" "}
              {q.energy.bids} bids with simple checks, so it shows little.
            </li>
            <li>
              <strong>Real documents:</strong> on {q.outside.reports} {q.outside.what}, it decided {q.outside.decided}{" "}
              and {q.outside.matching} matched the published answer. It left{" "}
              {percent(q.outside.review, q.outside.reports)} to a person, far more than on our own bids.
            </li>
            <li>
              <strong>A bid with hidden text</strong> telling the AI to pass it: flagged, and the text changed nothing.
            </li>
          </ul>
          <p className="mt-3">
            <a className="font-semibold text-brand underline" href={docUrl("13-accuracy-report.md")}>
              Read the full accuracy report
            </a>
          </p>
        </section>
      </div>

      <section className="card p-4" aria-labelledby="next">
        <h2 id="next" className="text-base font-bold">
          What we would do next
        </h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>Lower the confidence of anything read from a poor scan, because that is where it was wrongly sure.</li>
          <li>Test on a buyer&apos;s own past tenders, marked by two officers who do not see the AI&apos;s answers.</li>
          <li>
            Collect more bids that should fail. This run had only {ai.fails}, too few to measure wrong rejections.
          </li>
        </ol>
        <details className="mt-3">
          <summary className="font-semibold text-brand">Every answer, counted</summary>
          <div className="mt-2 overflow-x-auto">
            <table className="grid-table max-w-3xl">
              <thead>
                <tr>
                  <th>Right answer</th>
                  {STATUSES.map((s) => (
                    <th key={s}>AI said: {STATUS_LABEL[s].toLowerCase()}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {STATUSES.filter((w) => q.outcomes.some((o) => o.want === w)).map((want) => (
                  <tr key={want}>
                    <th scope="row">{STATUS_LABEL[want]}</th>
                    {STATUSES.map((got) => (
                      <td key={got}>{q.outcomes.find((o) => o.want === want && o.got === got)?.count ?? 0}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>
      <p>
        <Link href="/" className="btn">
          Back to the tenders
        </Link>
      </p>
    </Page>
  );
}

function Compare({
  title,
  intro,
  head,
  rows,
  note,
}: {
  title: string;
  intro: string;
  head: string;
  rows: Pair[];
  note: string;
}) {
  return (
    <section className="card p-4" aria-label={title}>
      <h2 className="text-base font-bold">{title}</h2>
      <p className="mt-1 max-w-4xl text-muted">{intro}</p>
      <div className="mt-3 overflow-x-auto">
        <table className="grid-table">
          <thead>
            <tr>
              <th>{head}</th>
              <th>AI: right when it decided</th>
              <th>AI: wrong</th>
              <th>AI: left to a person</th>
              <th>Simple program: wrong</th>
              <th>Simple program: left to a person</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ name, ai, simple }) => (
              <tr key={name} className={name === "All rules" ? "font-bold" : ""}>
                <th scope="row" className="text-left">
                  {name}
                </th>
                <td>
                  {ai.right} of {ai.decided} ({percent(ai.right, ai.decided)})
                </td>
                <td className={wrong(ai) ? "font-semibold text-fails" : ""}>{wrong(ai)}</td>
                <td>{ai.review}</td>
                <td className={wrong(simple) ? "font-semibold text-fails" : ""}>{wrong(simple)}</td>
                <td>{simple.review}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3">{note}</p>
    </section>
  );
}
