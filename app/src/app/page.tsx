"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bar, Page } from "@/components/ui";
import { mayOpen } from "@/lib/access";
import { day, rupees } from "@/lib/format";
import { position, stepsOf } from "@/lib/guide";
import { progress } from "@/lib/logic";
import { useStore } from "@/lib/store";

const HOW = [
  ["The AI reads", "It finds the facts in each bid and marks where they are on the page."],
  ["The code calculates", "Every sum, limit and ranking is worked out by fixed rules, never by the AI."],
  [
    "People decide",
    "Nobody is passed or rejected until a named person says so. The log keeps every decision and its reason.",
  ],
];

export default function Tenders() {
  const { tenders, choose, role } = useStore();
  const router = useRouter();
  return (
    <Page
      title="Choose a tender to start"
      intro="A government refinery is buying two things. Companies have sent bids, and you are on the committee that checks them. Every screen tells you what to do next. New here? Start with the energy audit, which has only 6 bids."
    >
      <ul className="grid gap-3 md:grid-cols-3">
        {HOW.map(([title, text]) => (
          <li key={title} className="border-l-4 border-brand pl-3">
            <strong>{title}.</strong> {text}
          </li>
        ))}
      </ul>
      {mayOpen(role, "/upload/") && (
        <section className="card flex flex-wrap items-center justify-between gap-3 p-4">
          <p>
            <strong>Have your own tender?</strong> Add its documents and the bids, and check them the same way.
          </p>
          <Link href="/upload/" className="btn">
            Test your own tender
          </Link>
        </section>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        {tenders.map(({ id: tid, bundle, state, started }) => {
          const { tender: t, bids } = bundle;
          const p = progress(bundle, state);
          const steps = stepsOf(bundle);
          const at = position(bundle, state);
          return (
            <section key={tid} className="card flex flex-col p-5" aria-labelledby={tid}>
              <h2 id={tid} className="text-lg font-bold">
                {t.title}
              </h2>
              <p className="text-muted">
                {t.number}. {t.buyer.name}
              </p>
              <p className="mt-3">{t.about.needs}</p>
              <p className="mt-1">
                <strong>How the winner is chosen:</strong> {t.about.winner}
              </p>
              <dl className="mt-4 grid grid-cols-3 gap-4">
                {[
                  ["Bids received", bids.length],
                  ["Estimated value", rupees(t.estimated_value)],
                  ["Bids closed on", day(t.dates.due)],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-xs text-muted">{k}</dt>
                    <dd className="text-base font-semibold">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-4">
                <p className="mb-1.5">
                  <strong>
                    {p.decided} of {p.total}
                  </strong>{" "}
                  checks decided by a person. Documents read by: {bundle.source}
                </p>
                <Bar value={p.decided} total={p.total} />
              </div>
              <ol className="mt-4 space-y-0.5">
                {steps.map((s, i) => (
                  <li
                    key={s.title}
                    aria-current={i === at ? "step" : undefined}
                    className={i === at ? "font-bold text-brand" : i < at ? "text-meets" : "text-muted"}
                  >
                    {i < at ? "✓" : `${i + 1}.`} {s.title}
                  </li>
                ))}
              </ol>
              <div className="mt-auto pt-5">
                <button
                  className="btn-main"
                  aria-label={`${started ? "Continue" : "Start"}: ${t.about.short}`}
                  onClick={() => {
                    choose(tid);
                    router.push(steps[at].href);
                  }}
                >
                  {started ? "Continue" : "Start"}
                </button>
              </div>
            </section>
          );
        })}
      </div>
      <section className="card flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <h2 className="font-bold">How much time does this save?</h2>
          <p className="text-muted">See the officer hours saved on each tender, and what they are worth.</p>
        </div>
        <Link href="/benefits/" className="btn">
          See the time saved
        </Link>
      </section>
    </Page>
  );
}
