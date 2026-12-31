"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { TimeSaved } from "@/components/time-saved";
import { Notice, Page } from "@/components/ui";
import {
  call,
  suggested,
  total,
  when,
  workOfUpload,
  type Entry,
  type PriceTotals,
  type Recommendation,
  type TenderRule,
} from "@/lib/upload";
import type { StepProps } from "./page";
import { Settle } from "./settle";

export function ReportStep(props: StepProps) {
  const { project, at, decide, working, role, go } = props;
  const [reason, setReason] = useState("");
  const approved = project.log.findLast((e) => e.type === "technical_done") as Entry<"technical_done"> | undefined;
  const settled: Recommendation | null = project.submitted ?? approved ?? null;
  const ready = !at.undecided.length && !at.unmarked.length;
  const returned = project.log.findLast((e) => ["returned", "submitted"].includes(e.type));

  return (
    <Page
      title="Technical report and price bids"
      intro="The chair approves the technical result first. Only then are the price files of qualified bidders opened."
      actions={
        settled && (
          <button className="btn" onClick={() => window.print()}>
            Print or save as PDF
          </button>
        )
      }
    >
      <section className="card p-4" aria-labelledby="technical">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="technical" className="text-base font-bold">
            1. Technical result
          </h2>
          {approved ? (
            <span className="font-semibold text-meets">
              {approved.by === "chair" ? "Approved by the chair" : "Finished"}, {when(approved.at)}
            </span>
          ) : project.submitted && role === "chair" ? (
            <button className="btn-main" disabled={working} onClick={() => decide("approve")}>
              Approve technical report
            </button>
          ) : (
            <span className="text-muted print:hidden">
              {project.submitted
                ? "With the chair for approval"
                : at.undecided.length
                  ? "Decide every result first."
                  : at.unmarked.length
                    ? "Give the quality marks first."
                    : role === "officer"
                      ? ""
                      : "The officer has not sent this report yet."}
            </span>
          )}
        </div>
        {ready && <TimeSaved work={workOfUpload(project)} />}
        {returned?.type === "returned" && !settled && (
          <div className="mt-3">
            <Notice tone="warn">
              <strong>The chair returned the report:</strong> {returned.reason}
            </Notice>
          </div>
        )}
        {!settled && at.undecided.length > 0 && (
          <div className="mt-3">
            <Notice tone="warn">
              <strong>{at.undecided.length} results are still undecided.</strong>{" "}
              <Link className="text-brand underline" href={go("evaluation")}>
                Go to the evaluation
              </Link>
            </Notice>
          </div>
        )}
        {settled ? (
          <Lists project={project} at={at} {...settled} />
        ) : (
          ready && role === "officer" && <Recommend {...props} />
        )}
        {project.submitted && !project.technical_done && role === "chair" && (
          <div className="mt-5 flex flex-wrap items-end gap-3 border-t border-line pt-4 print:hidden">
            <label className="min-w-72 flex-1">
              Or return it to the officer. What should they look at again?
              <input className="field mt-1 block w-full" value={reason} onChange={(e) => setReason(e.target.value)} />
            </label>
            <button className="btn" disabled={working || !reason.trim()} onClick={() => decide("return", { reason })}>
              Return the report
            </button>
          </div>
        )}
      </section>
      <Prices {...props} />
      <p className="hidden text-sm print:block">
        The AI suggested the results and people decided them. The AI&apos;s accuracy on this tender has not been
        measured.
      </p>
      {ready && <TimeSaved work={workOfUpload(project)} report />}
    </Page>
  );
}

function Lists({ project, at, qualified, reasons }: Recommendation & Pick<StepProps, "project" | "at">) {
  const marks = (b: string) => {
    const sum = project.scoring?.groups.length ? total(project.scoring, at.made.points, b) : null;
    return sum === null ? "" : ` (${sum} marks)`;
  };
  return (
    <div className="mt-4 grid gap-6 lg:grid-cols-2">
      <div>
        <h3 className="font-semibold">Qualified ({qualified.length})</h3>
        <ul className="mt-1 space-y-0.5" data-testid="qualified">
          {qualified.map((b) => (
            <li key={b}>
              {b}
              {marks(b)}
            </li>
          ))}
          {!qualified.length && <li className="text-muted">None</li>}
        </ul>
      </div>
      <div>
        <h3 className="font-semibold">Not qualified ({Object.keys(reasons).length})</h3>
        <ul className="mt-1 space-y-1.5" data-testid="not-qualified">
          {Object.entries(reasons).map(([b, why]) => (
            <li key={b}>
              {b}
              {marks(b)}
              <span className="block text-muted">{why}</span>
            </li>
          ))}
          {!Object.keys(reasons).length && <li className="text-muted">None</li>}
        </ul>
      </div>
    </div>
  );
}

/** The officer's recommendation, filled in from the decisions. It can be changed with a reason. */
function Recommend({ project, at, decide, busy }: StepProps) {
  const [changed, setChanged] = useState<Record<string, { qualifies: boolean; reason: string }>>({});
  const answer = (b: string) => changed[b] ?? suggested(project, at, b);
  const low = (b: string) => {
    const scoring = project.scoring!;
    const sum = scoring.groups.length ? total(scoring, at.made.points, b) : null;
    return sum !== null && scoring.threshold !== null && sum < scoring.threshold;
  };
  const ready = at.bidders.every((b) => answer(b).qualifies || answer(b).reason.trim());
  return (
    <div className="mt-4 print:hidden">
      <p className="text-muted">Filled in from the decisions. Change it if the tender&apos;s rules say otherwise.</p>
      <table className="grid-table mt-2">
        <thead>
          <tr>
            <th>Bidder</th>
            <th>Recommendation</th>
            <th className="w-1/2">Reason</th>
          </tr>
        </thead>
        <tbody>
          {at.bidders.map((b) => {
            const a = answer(b);
            return (
              <tr key={b}>
                <td className="font-semibold">{b}</td>
                <td className="whitespace-nowrap">
                  {([true, false] as const).map((q) => (
                    <label key={String(q)} className="mr-4">
                      <input
                        type="radio"
                        name={`q-${b}`}
                        aria-label={`${b} ${q ? "qualifies" : "does not qualify"}`}
                        checked={a.qualifies === q}
                        disabled={busy || (q && low(b))}
                        onChange={() => setChanged({ ...changed, [b]: { qualifies: q, reason: q ? "" : a.reason } })}
                      />{" "}
                      {q ? "Qualifies" : "Does not qualify"}
                    </label>
                  ))}
                </td>
                <td>
                  {!a.qualifies && (
                    <textarea
                      className="field w-full"
                      rows={2}
                      aria-label={`Reason ${b} does not qualify`}
                      value={a.reason}
                      disabled={busy}
                      onChange={(e) => setChanged({ ...changed, [b]: { qualifies: false, reason: e.target.value } })}
                    />
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <button
        className="btn-main mt-3"
        disabled={busy || !ready}
        onClick={() => decide("submit", { results: Object.fromEntries(at.bidders.map((b) => [b, answer(b)])) })}
      >
        Send to the chair
      </button>
    </div>
  );
}

function Prices(props: StepProps) {
  const { project, decide, working, role } = props;
  const files = project.files.filter((f) => f.role === "price");
  const open = files.filter((f) => project.opened && project.qualified.includes(f.bidder ?? ""));
  const [seen, setSeen] = useState<{ files: Record<string, PriceTotals>; rule: TenderRule | null } | null>(null);
  const found = seen?.files;
  useEffect(() => {
    if (project.opened)
      call<NonNullable<typeof seen>>("GET", `projects/${project.id}/prices`).then(setSeen, () =>
        setSeen({ files: {}, rule: null }),
      );
  }, [project.opened, project.id]);
  const differ = open.filter((f) => found?.[f.id]?.agree === false);
  return (
    <>
      <section className="card p-4" aria-labelledby="prices">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="prices" className="text-base font-bold">
            2. Price bids
          </h2>
          {!project.opened && (
            <span className="flex items-center gap-3 print:hidden">
              {!project.technical_done && (
                <span className="text-muted">The chair approves the technical report first.</span>
              )}
              {project.technical_done && role !== "chair" && (
                <span className="text-muted">Only the committee chair can open prices.</span>
              )}
              <button
                className="btn-main"
                disabled={working || !project.technical_done || role !== "chair"}
                onClick={() => decide("open_prices")}
              >
                Open the prices of {project.technical_done ? project.qualified.length : 0} bidders
              </button>
            </span>
          )}
        </div>
        {!project.opened ? (
          <p className="mt-2 text-muted">All {files.length} price files are sealed. None has been read or opened.</p>
        ) : (
          <div className="mt-2 space-y-3">
            <p>
              {open.length} opened. {files.length - open.length} stay sealed. BidVaLens looks for the totals in each
              file, checks that they agree, and multiplies quantity by rate where the file has such a table.
            </p>
            {differ.map((f) => (
              <Notice key={f.id} tone="stop">
                <strong>{f.bidder}: the totals in this price file do not agree.</strong> The next part shows why, and
                what to do.
              </Notice>
            ))}
            {!open.length ? (
              <p className="text-muted">No price file was added for a bidder who qualified.</p>
            ) : (
              <table className="grid-table" data-testid="price-files">
                <thead>
                  <tr>
                    <th>Bidder</th>
                    <th>File</th>
                    <th>Totals</th>
                    <th>Do they agree?</th>
                  </tr>
                </thead>
                <tbody>
                  {open.map((f) => {
                    const p = found?.[f.id];
                    return (
                      <tr key={f.id}>
                        <td className="font-semibold">{f.bidder}</td>
                        <td>
                          {f.name.toLowerCase().endsWith(".pdf") ? (
                            <a
                              className="break-all text-brand underline"
                              href={`/api/projects/${project.id}/files/${f.id}/original`}
                              target="_blank"
                              rel="noreferrer"
                            >
                              {f.name}
                            </a>
                          ) : (
                            <>{f.name} (open it from your own copy)</>
                          )}
                        </td>
                        <td>
                          {!p && "Reading…"}
                          {p?.totals.map((t, i) => (
                            <span key={i} className="block">
                              <strong>{t.shown}</strong>{" "}
                              <span className="text-muted">
                                {t.label}, page {t.page}
                              </span>
                            </span>
                          ))}
                          {p && !p.totals.length && <span className="text-muted">None found. Open the file.</span>}
                        </td>
                        <td className="whitespace-nowrap font-semibold">
                          {p?.agree === true && <span className="text-meets">Yes</span>}
                          {p?.agree === false && <span className="text-fails">No. Check</span>}
                          {p?.agree === null && <span className="text-muted">Nothing to compare</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}
      </section>
      {project.opened && seen && <Settle {...props} found={seen.files} rule={seen.rule} />}
    </>
  );
}
