"use client";

import { Notice, Page } from "@/components/ui";
import { total } from "@/lib/upload";
import type { StepProps } from "./page";

export function PointsStep({ project, at, decide, busy }: StepProps) {
  const scoring = project.scoring!;
  const { made, bidders } = at;
  if (!scoring.groups.length)
    return (
      <Page title="Quality marks">
        <Notice>This tender gives no marks. Each criterion is simply met or not.</Notice>
      </Page>
    );
  return (
    <Page title="Quality marks" intro="You give the marks; the AI never does. BidVaLens only adds them up.">
      <section className="card overflow-x-auto">
        <table className="grid-table">
          <thead>
            <tr>
              <th>Bidder</th>
              {scoring.groups.map((g, i) => (
                <th key={i} className="min-w-32">
                  {g.title} (max {g.points})
                </th>
              ))}
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {bidders.map((b) => {
              const sum = total(scoring, made.points, b);
              return (
                <tr key={b}>
                  <td className="font-semibold">{b}</td>
                  {scoring.groups.map((g, i) => (
                    <td key={i}>
                      <input
                        type="number"
                        step="0.25"
                        min={0}
                        max={g.points}
                        className="field w-20"
                        aria-label={`${b}, points for ${g.title}`}
                        disabled={busy}
                        defaultValue={made.points[`${b}/${i + 1}`] ?? ""}
                        onBlur={(e) => {
                          const value = e.target.value;
                          if (value !== "" && Number(value) !== made.points[`${b}/${i + 1}`])
                            void decide("points", { bidder: b, group: i + 1, points: value });
                        }}
                      />
                    </td>
                  ))}
                  <td>
                    <strong>{sum ?? "–"}</strong>
                    {sum !== null && scoring.threshold !== null && (
                      <span className="block text-xs text-muted">
                        {sum >= scoring.threshold ? "Reaches" : "Below"} {scoring.threshold}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </Page>
  );
}
