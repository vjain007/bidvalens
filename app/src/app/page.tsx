"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bar, Notice, Page } from "@/components/ui";
import { day, ROLE_LABEL, rupees } from "@/lib/format";
import { hasWork, position, stepsOf } from "@/lib/guide";
import { progress } from "@/lib/logic";
import { useStore } from "@/lib/store";

const MORE = [
  {
    href: "/accuracy/",
    title: "How accurate is the AI?",
    text: "Its score on bids it had not seen, and every mistake it made.",
    link: "See the accuracy",
  },
  {
    href: "/benefits/",
    title: "How much time does this save?",
    text: "The officer hours saved on each tender, and what they are worth.",
    link: "See the time saved",
  },
  {
    href: "/about/",
    title: "How was this built?",
    text: "The path from the problem to a plan for a real trial.",
    link: "See how it was built",
  },
];

export default function Tenders() {
  const { tenders, choose, role, signOut } = useStore();
  const router = useRouter();
  return (
    <Page
      title="Choose a tender to start"
      intro="A government refinery is buying two things. Companies have sent bids, and you are on the committee that checks them. Every screen tells you what to do next. New here? Start with the valves, which has the fewest steps."
    >
      {!hasWork(tenders)[role] && (
        <Notice tone="warn">
          <p>
            <strong>There is nothing for the {ROLE_LABEL[role].toLowerCase()} to do yet.</strong> The evaluation officer
            checks the bids first.
          </p>
          <button className="btn-main mt-2" onClick={() => signOut("officer")}>
            Sign in as the evaluation officer
          </button>
        </Notice>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        {tenders.map(({ id: tid, bundle, state, started }) => {
          const { tender: t, bids } = bundle;
          const p = progress(bundle, state);
          const steps = stepsOf(bundle);
          const at = position(bundle, state);
          return (
            <section key={tid} className="card flex flex-col p-5" aria-labelledby={tid}>
              <div className="flex items-start justify-between gap-4">
                {" "}
                <h2 id={tid} className="text-lg font-bold">
                  {t.title}
                </h2>
                <button
                  className="btn-main shrink-0 px-6"
                  aria-label={`${started ? "Continue" : "Start"}: ${t.about.short}`}
                  onClick={() => {
                    choose(tid);
                    router.push(steps[at].href);
                  }}
                >
                  {started ? "Continue" : "Start"}
                </button>
              </div>{" "}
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
            </section>
          );
        })}
      </div>
      {role === "officer" && (
        <section className="card flex flex-wrap items-center justify-between gap-3 p-4">
          <p>
            <strong>Have your own tender?</strong> Add its documents and the bids, and check them the same way.
          </p>
          <Link href="/upload/" className="btn">
            Test your own tender
          </Link>
        </section>
      )}
      <section aria-label="More about BidVaLens" className="grid gap-4 md:grid-cols-3">
        {MORE.map((m) => (
          <div key={m.href} className="card flex flex-col items-start p-5">
            <h2 className="font-bold">{m.title}</h2>
            <p className="mb-3 mt-1 text-muted">{m.text}</p>
            <Link href={m.href} className="btn mt-auto">
              {m.link}
            </Link>
          </div>
        ))}
      </section>
    </Page>
  );
}
