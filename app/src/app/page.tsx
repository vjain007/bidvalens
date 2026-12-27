"use client";

import Link from "next/link";
import { Bar, Page } from "@/components/ui";
import { day, rupees } from "@/lib/format";
import { progress, stage } from "@/lib/logic";
import { useStore } from "@/lib/store";

const STAGES = ["Criteria", "Technical evaluation", "Technical report", "Open prices", "Comparative statement"];
const NEXT = ["/setup/", "/matrix/", "/report/", "/report/", "/report/"];

export default function Tenders() {
  const { bundle, state } = useStore();
  const { tender: t, bids } = bundle;
  const p = progress(bundle, state);
  const at = stage(bundle, state);
  const elapsed = Math.floor((Date.parse(state.now) - Date.parse(t.dates.due)) / 86_400_000);
  return (
    <Page
      title="Tenders"
      intro="Progress of each tender from bid opening to the comparative statement."
      actions={
        <Link href="/upload/" className="btn">
          Test your own tender
        </Link>
      }
    >
      <section className="card p-5" aria-labelledby="t1">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 id="t1" className="text-lg font-bold">
              {t.title}
            </h2>
            <p className="text-muted">
              {t.number}. {t.buyer.name}
            </p>
          </div>
          <Link href={NEXT[at.index]} className="btn-main">
            Continue
          </Link>
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-5">
          {[
            ["Bids received", bids.length],
            ["Estimated value", rupees(t.estimated_value)],
            ["Bids closed on", day(t.dates.due)],
            ["Days since bids closed", elapsed],
            ["Bids valid until", day(t.dates.bid_valid_until)],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="text-xs text-muted">{k}</dt>
              <dd className="text-base font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-5">
          <p className="mb-1.5">
            <strong>
              {p.decided} of {p.total}
            </strong>{" "}
            findings decided by an officer
          </p>
          <Bar value={p.decided} total={p.total} />
        </div>
        <ol className="mt-5 grid gap-2 md:grid-cols-5">
          {STAGES.map((s, i) => (
            <li
              key={s}
              aria-current={i === at.index ? "step" : undefined}
              className={`border-t-4 pt-2 ${i < at.index ? "border-meets" : i === at.index ? "border-brand font-bold" : "border-line text-muted"}`}
            >
              {i + 1}. {s}
              {i < at.index && <span className="sr-only"> (done)</span>}
            </li>
          ))}
        </ol>
      </section>
    </Page>
  );
}
