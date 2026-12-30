"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { money, one } from "@/components/time-saved";
import { Page } from "@/components/ui";
import { mayOpen } from "@/lib/access";
import { count } from "@/lib/format";
import {
  ASSUMPTIONS,
  DEFAULTS,
  keepAssumptions,
  savedAssumptions,
  saving,
  usable,
  workOf,
  type Assumptions,
  type Work,
} from "@/lib/savings";
import { useStore } from "@/lib/store";
import { call } from "@/lib/upload";

const asTyped = (a: Assumptions) => Object.fromEntries(Object.entries(a).map(([k, v]) => [k, String(v)])) as Typed;
type Typed = Record<keyof Assumptions, string>;
type Row = Work & { own?: boolean };

export default function Savings() {
  const { tenders, role } = useStore();
  const [own, setOwn] = useState<Row[]>([]);
  const [typed, setTyped] = useState(() => asTyped(savedAssumptions()));
  const uploads = mayOpen(role, "/upload/");

  useEffect(() => {
    // Uploaded tenders exist only beside the local program. On the public site the samples stand alone.
    if (!uploads) return;
    call<{ id: string; name: string; bidders: number; checks: number; clear: number }[]>("GET", "projects").then(
      (found) =>
        setOwn(
          found.map((p) => ({ id: p.id, name: p.name, bids: p.bidders, checks: p.checks, clear: p.clear, own: true })),
        ),
      () => {},
    );
  }, [uploads]);

  const isWrong = (text: string) => !text.trim() || !usable(Number(text));
  const wrong = ASSUMPTIONS.filter(({ id }) => isWrong(typed[id]));
  function change(next: Assumptions | Typed) {
    const text = asTyped(next as Assumptions);
    setTyped(text);
    if (!Object.values(text).some(isWrong))
      keepAssumptions(
        Object.fromEntries(Object.entries(text).map(([k, v]) => [k, Number(v)])) as unknown as Assumptions,
      );
  }
  const a = Object.fromEntries(Object.entries(typed).map(([k, v]) => [k, Number(v)])) as unknown as Assumptions;
  const rows: Row[] = [...tenders.map((t) => workOf(t.id, t.bundle)), ...(uploads ? own : [])];
  const checked = rows.filter((r) => r.checks > 0);
  const sum = checked
    .map((r) => saving(r, a))
    .reduce((t, s) => ({ hours: t.hours + s.hours, rupees: t.rupees + s.rupees }), {
      hours: 0,
      rupees: 0,
    });

  return (
    <Page
      title="Time and effort saved"
      intro="An estimate of the officer time saved on each tender, and what that time is worth. The cost of BidVaLens is not included."
    >
      {wrong.length > 0 ? (
        <p role="alert" className="card p-5 font-semibold text-fails">
          Type a number of 0 or more, without commas, for: {wrong.map((w) => w.label.toLowerCase()).join(", ")}.
        </p>
      ) : (
        <>
          <section className="card p-5" aria-label="Total">
            <p className="text-muted">Estimated officer time saved so far</p>
            <p className="text-3xl font-bold" data-testid="total">
              {one(sum.hours)} hours
            </p>
            <p className="mt-1">
              Worth {money(sum.rupees)}, across {count(checked.length)} {checked.length === 1 ? "tender" : "tenders"}
            </p>
          </section>
          <section className="card overflow-x-auto" aria-label="Each tender">
            <table className="grid-table">
              <thead>
                <tr>
                  <th>Tender</th>
                  <th className="text-right!">Bids</th>
                  <th className="text-right!">Checks</th>
                  <th className="text-right!">Clear from the AI</th>
                  <th className="text-right!">Need a person</th>
                  <th className="text-right!">Hours by hand</th>
                  <th className="text-right!">Hours with BidVaLens</th>
                  <th className="text-right!">Hours saved</th>
                  <th className="text-right!">Worth</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const s = saving(r, a);
                  return (
                    <tr key={r.id}>
                      <td>
                        <strong>{r.name}</strong>
                        <span className="block text-xs text-muted">{r.own ? "Your own tender" : "Sample tender"}</span>
                      </td>
                      <td className="text-right">{count(r.bids)}</td>
                      {r.checks ? (
                        <>
                          <td className="text-right">{count(r.checks)}</td>
                          <td className="text-right">{count(r.clear)}</td>
                          <td className="text-right">{count(r.checks - r.clear)}</td>
                          <td className="text-right">{one(s.before)}</td>
                          <td className="text-right">{one(s.after)}</td>
                          <td className="text-right font-bold">{one(s.hours)}</td>
                          <td className="text-right">{money(s.rupees)}</td>
                        </>
                      ) : (
                        <td colSpan={7} className="text-right text-muted">
                          Counted once the AI has checked its bids
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        </>
      )}
      {uploads && (
        <p>
          A tender you upload is added here when its bids have been checked.{" "}
          <Link href="/upload/" className="font-semibold text-brand underline">
            Upload a tender
          </Link>
        </p>
      )}
      <section className="card p-5" aria-labelledby="how">
        <h2 id="how" className="font-bold">
          How this is worked out
        </h2>
        <p className="mt-1 max-w-3xl">
          A check is one rule applied to one bid. By hand, officers do every check in full. With BidVaLens, they quickly
          confirm the clear results and do the rest in full. The number of checks comes from each tender. The times and
          the cost below are <strong>illustrative assumptions</strong>, not measurements, so change them to fit your
          office.
        </p>
        <div className="mt-4 grid gap-x-8 gap-y-3 md:grid-cols-2">
          {ASSUMPTIONS.map((f) => (
            <label key={f.id} className="flex items-center justify-between gap-3">
              <span>
                {f.label}
                <span className="block text-xs text-muted">Illustrative assumption</span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                {f.unit === "₹" && "₹"}
                <input
                  className={`field w-20 text-right ${wrong.includes(f) ? "border-fails" : ""}`}
                  inputMode="decimal"
                  aria-label={f.label}
                  aria-invalid={wrong.includes(f)}
                  value={typed[f.id]}
                  onChange={(e) => change({ ...typed, [f.id]: e.target.value })}
                />
                <span className="w-14 text-muted">{f.unit !== "₹" && f.unit}</span>
              </span>
            </label>
          ))}
        </div>
        <button type="button" className="btn mt-4" onClick={() => change(DEFAULTS)}>
          Restore the assumptions
        </button>
        <p className="mt-4 text-muted">
          Hours saved are time for other work. They become cash only if spending falls. Quality marks, letters to
          bidders and committee meetings are left out on both sides.
        </p>
      </section>
    </Page>
  );
}
