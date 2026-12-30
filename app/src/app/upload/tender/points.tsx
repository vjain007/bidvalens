"use client";

import { useState } from "react";
import { TimeSaved } from "@/components/time-saved";
import { Notice } from "@/components/ui";
import { decided, READ_LABEL, total, workOfUpload, type ReadStatus } from "@/lib/upload";
import type { StepProps } from "./page";

export function PointsStep({ project, act, busy }: StepProps) {
  const scoring = project.scoring!;
  const made = decided(project.log);
  const bidders = project.bidders.filter((b) => project.findings[b]);
  const count = (b: string, status: ReadStatus) =>
    project.criteria.filter(
      (c) => c.include && (made.findings[`${b}/${c.id}`]?.status ?? project.findings[b][c.id]?.status) === status,
    ).length;
  const undecided = bidders.reduce(
    (n, b) => n + project.criteria.filter((c) => c.include && !made.findings[`${b}/${c.id}`]).length,
    0,
  );
  const prices = project.files.filter((f) => f.role === "price");
  const [answers, setAnswers] = useState<Record<string, { qualifies: boolean | null; reason: string }>>({});
  const answer = (b: string) => answers[b] ?? { qualifies: null, reason: "" };
  const final = project.log.findLast((e) => e.type === "technical_done");
  const blocked = (b: string) => {
    const sum = total(scoring, made.points, b);
    return scoring.groups.length > 0 && (sum === null || (scoring.threshold !== null && sum < scoring.threshold));
  };
  const ready = bidders.every((b) => {
    const a = answer(b);
    return a.qualifies === true ? !blocked(b) : a.qualifies === false && a.reason.trim() !== "";
  });

  return (
    <div className="space-y-4">
      {scoring.groups.length > 0 && (
        <Notice>You give the points; the AI never does. BidVaLens only adds them up.</Notice>
      )}
      <section className="card overflow-x-auto">
        <table className="grid-table">
          <thead>
            <tr>
              <th>Bidder</th>
              {(["FOUND", "GAP", "NOT_FOUND", "CHECK"] as const).map((s) => (
                <th key={s}>{READ_LABEL[s]}</th>
              ))}
              {scoring.groups.map((g, i) => (
                <th key={i} className="min-w-32">
                  {g.title} (max {g.points})
                </th>
              ))}
              {scoring.groups.length > 0 && <th>Total</th>}
            </tr>
          </thead>
          <tbody>
            {bidders.map((b) => {
              const sum = total(scoring, made.points, b);
              return (
                <tr key={b}>
                  <td className="font-semibold">{b}</td>
                  {(["FOUND", "GAP", "NOT_FOUND", "CHECK"] as const).map((s) => (
                    <td key={s}>{count(b, s)}</td>
                  ))}
                  {scoring.groups.map((g, i) => (
                    <td key={i}>
                      <input
                        type="number"
                        step="0.25"
                        min={0}
                        max={g.points}
                        className="field w-20"
                        aria-label={`${b}, points for ${g.title}`}
                        disabled={busy || project.technical_done}
                        defaultValue={made.points[`${b}/${i + 1}`] ?? ""}
                        onBlur={(e) => {
                          const value = e.target.value;
                          if (value !== "" && Number(value) !== made.points[`${b}/${i + 1}`])
                            void act("POST", "decide", { type: "points", bidder: b, group: i + 1, points: value });
                        }}
                      />
                    </td>
                  ))}
                  {scoring.groups.length > 0 && (
                    <td>
                      <strong>{sum ?? "–"}</strong>
                      {sum !== null && scoring.threshold !== null && (
                        <span className="block text-xs text-muted">
                          {sum >= scoring.threshold ? "Reaches" : "Below"} {scoring.threshold}
                        </span>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
      <section className="card overflow-x-auto">
        <h2 className="px-3 pt-3 font-bold">Who qualifies</h2>
        <table className="grid-table">
          <tbody>
            {bidders.map((b) => (
              <tr key={b}>
                <td className="w-1/4 font-semibold">{b}</td>
                {project.technical_done ? (
                  <td>
                    {project.qualified.includes(b)
                      ? "Qualifies"
                      : `Does not qualify: ${final?.type === "technical_done" ? final.reasons[b] : ""}`}
                  </td>
                ) : (
                  <td className="flex flex-wrap items-center gap-4">
                    <label>
                      <input
                        type="radio"
                        name={`q-${b}`}
                        disabled={blocked(b)}
                        checked={answer(b).qualifies === true}
                        onChange={() => setAnswers({ ...answers, [b]: { ...answer(b), qualifies: true } })}
                      />{" "}
                      Qualifies
                    </label>
                    <label>
                      <input
                        type="radio"
                        name={`q-${b}`}
                        checked={answer(b).qualifies === false}
                        onChange={() => setAnswers({ ...answers, [b]: { ...answer(b), qualifies: false } })}
                      />{" "}
                      Does not qualify
                    </label>
                    {answer(b).qualifies === false && (
                      <input
                        className="field flex-1"
                        placeholder="Reason"
                        aria-label={`Reason ${b} does not qualify`}
                        value={answer(b).reason}
                        onChange={(e) => setAnswers({ ...answers, [b]: { qualifies: false, reason: e.target.value } })}
                      />
                    )}
                    {blocked(b) && (
                      <span className="text-xs text-muted">
                        Needs points for every part{scoring.threshold !== null && `, ${scoring.threshold} or more`}
                      </span>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {!project.technical_done && (
          <div className="flex flex-wrap items-center gap-4 p-3">
            <button
              className="btn-main"
              disabled={busy || !ready}
              onClick={() => {
                if (confirm("Finish the technical check? Points and results can't be changed afterwards."))
                  void act("POST", "decide", { type: "technical_done", results: answers });
              }}
            >
              Finish the technical check
            </button>
            {undecided > 0 && (
              <p className="font-semibold text-review">{undecided} results have not been checked by a person.</p>
            )}
          </div>
        )}
      </section>
      {project.technical_done && (
        <section className="card px-4 pb-4 pt-2">
          <TimeSaved work={workOfUpload(project)} />
        </section>
      )}
      <section className="card space-y-2 p-4">
        <h2 className="font-bold">Prices</h2>
        <p className="text-muted">
          {project.technical_done
            ? "Only the price files of bidders who qualify are open."
            : `${prices.length} price files stay closed until the technical check is finished.`}{" "}
          BidVaLens does not compare prices for uploaded tenders yet.
        </p>
        <ul className="space-y-1">
          {prices
            .filter((f) => project.technical_done && project.qualified.includes(f.bidder ?? ""))
            .map((f) => (
              <li key={f.id}>
                {f.bidder}:{" "}
                {f.name.toLowerCase().endsWith(".pdf") ? (
                  <a
                    className="text-brand underline"
                    href={`/api/projects/${project.id}/files/${f.id}/original`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {f.name}
                  </a>
                ) : (
                  <>{f.name} (open it from your own copy)</>
                )}
              </li>
            ))}
        </ul>
      </section>
    </div>
  );
}
