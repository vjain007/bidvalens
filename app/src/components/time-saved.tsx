"use client";

import Link from "next/link";
import { rupees } from "@/lib/format";
import { savedAssumptions, saving, type Work } from "@/lib/savings";

export const one = (n: number) => new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 }).format(n);
export const money = (n: number) => (n <= -0.5 ? `−${rupees(Math.round(-n))}` : rupees(Math.round(Math.abs(n))));

/** One tender's estimate, in words. `report` is the closing note of the printed report. */
export function TimeSaved({ work, report }: { work: Pick<Work, "checks" | "clear">; report?: boolean }) {
  const a = savedAssumptions();
  const s = saving(work, a);
  const whole = (n: number) => one(Math.round(n));
  const [before, after] = [whole(s.before), whole(s.after)];
  const result =
    s.hours > 0
      ? `about ${whole(s.hours)} officer hours saved, worth ${money(s.rupees)}`
      : `no time saved, because a tender this small does not make up for the setup`;
  if (report)
    return (
      <section className="hidden print:block" data-testid="time-note">
        <h2 className="font-bold">Note on time. An estimate, not part of the evaluation</h2>
        <p>
          The AI read the bids and gave clear results for {work.clear} of {work.checks} checks. Officers confirmed those
          and did the rest themselves. Estimated officer time: {after} hours, against {before} by hand: {result}. This
          assumes {a.byHand} minutes for a check by hand, {a.clear} to confirm a clear result, {a.setup} hours of setup,{" "}
          {a.officers} officers and {rupees(a.rate)} an hour. These times were not measured.
        </p>
      </section>
    );
  return (
    <p className="mt-2 print:hidden" data-testid="time-saved">
      <strong>Estimated officer time:</strong> {after} hours, against {before} by hand. That is {result}.{" "}
      <Link href="/benefits/" className="text-brand underline">
        How this is estimated
      </Link>
    </p>
  );
}
