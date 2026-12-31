"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Notice, Page } from "@/components/ui";
import { limitFor, type Quote, type UploadCriterion } from "@/lib/upload";
import { Sending } from "./ai";
import type { StepProps } from "./page";
import { Viewer } from "./viewer";

type Draft = Omit<UploadCriterion, "id"> & { id?: string; key: string };

export function CriteriaStep({ project, act, busy, role, go }: StepProps) {
  const router = useRouter();
  const scoring = project.scoring!;
  const [rows, setRows] = useState<Draft[]>(() => project.criteria.map((c) => ({ ...c, key: c.id })));
  const [threshold, setThreshold] = useState(scoring.threshold?.toString() ?? "");
  const [due, setDue] = useState(scoring.due ?? "");
  const [groups, setGroups] = useState(scoring.groups);
  const [open, setOpen] = useState<string | null>(null);
  const [changed, setChanged] = useState(false);
  const [quote, setQuote] = useState<Quote | null>(null);
  const kept = rows.filter((r) => r.include).length;
  const missed = project.criteria.filter((c) => c.added && !c.left_out).length;
  const left = rows.filter((r) => r.left_out);
  const nameOf = (id: string | null) => rows.find((r) => r.id === id)?.title ?? "another entry";
  const limit = limitFor(project.cost.findings);
  const settled = project.confirmed && !changed;

  function edit(key: string, change: Partial<Draft>) {
    setChanged(true);
    setRows(rows.map((r) => (r.key === key ? { ...r, ...change } : r)));
  }
  function add() {
    const key = `new-${rows.length}`;
    setChanged(true);
    setRows([
      ...rows,
      {
        key,
        section: "",
        title: "",
        requirement: "",
        kind: "fact",
        group: null,
        quote: "",
        file: null,
        page: null,
        box: null,
        checked: false,
        include: true,
      },
    ]);
    setOpen(key);
  }
  function show(row: Draft) {
    setOpen(open === row.key ? null : row.key);
    if (row.file && row.page) setQuote({ file: row.file, page: row.page, box: row.box, quote: row.quote });
  }
  async function confirm() {
    const body = {
      criteria: rows,
      scoring: { threshold: threshold === "" ? null : Number(threshold), groups, due },
      confirm: true,
    };
    if (await act("POST", "criteria", body)) setChanged(false);
  }

  const item = (r: Draft) => (
    <li key={r.key} className="border-b border-line/70 px-3 py-2 last:border-b-0">
      <div className="flex items-start gap-3">
        <input
          type="checkbox"
          className="mt-1"
          checked={r.include}
          aria-label={`Use ${r.title || "new criterion"}`}
          onChange={(e) => edit(r.key, { include: e.target.checked })}
        />
        <button className="flex-1 text-left" aria-expanded={open === r.key} onClick={() => show(r)}>
          <span className="font-semibold">{r.title || "New criterion"}</span>
          <span className="text-muted">
            {r.section && ` · ${r.section}`}
            {r.kind === "judgement" && " · people judge"}
          </span>
          {open !== r.key && <span className="block text-muted">{r.requirement}</span>}
          {!!r.options?.length && (
            <span className="block text-muted">
              The program compares the sizes: {r.options.map((o) => `${o.count} of ${o.each} or more`).join(", or ")}.
            </span>
          )}
          {r.left_out && (
            <span className="block font-semibold text-review">
              {r.left_out.why === "repeat" ? `Repeats “${nameOf(r.left_out.of)}”.` : "Not something a bid can show."}
            </span>
          )}
          {r.added && !r.left_out && (
            <span className="block font-semibold text-review">Not in the AI&apos;s list. Added by the program.</span>
          )}
          {!r.checked && r.quote && (
            <span className="block font-semibold text-review">Quote not found in the tender. Check it.</span>
          )}
        </button>
      </div>
      {open === r.key && (
        <div className="ml-6 mt-2 space-y-2">
          <label className="block">
            Name
            <input
              className="field block w-full"
              value={r.title}
              onChange={(e) => edit(r.key, { title: e.target.value })}
            />
          </label>
          <label className="block">
            What a complete answer contains
            <textarea
              className="field block w-full"
              rows={3}
              value={r.requirement}
              onChange={(e) => edit(r.key, { requirement: e.target.value })}
            />
          </label>
          <div className="flex flex-wrap gap-3">
            <label>
              Type{" "}
              <select
                className="field"
                value={r.kind}
                onChange={(e) => edit(r.key, { kind: e.target.value as Draft["kind"] })}
              >
                <option value="fact">Fact to check</option>
                <option value="judgement">People judge the quality</option>
              </select>
            </label>
            {groups.length > 0 && (
              <label>
                Scored in{" "}
                <select
                  className="field"
                  value={r.group ?? ""}
                  onChange={(e) => edit(r.key, { group: e.target.value ? Number(e.target.value) : null })}
                >
                  <option value="">Not scored</option>
                  {groups.map((_, i) => (
                    <option key={i} value={i + 1}>
                      Part {i + 1}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </div>
      )}
    </li>
  );

  return (
    <Page
      title="Evaluation criteria"
      intro="Every bid is checked against this list. Select a criterion to see where the tender asks for it."
    >
      <section className="card flex flex-wrap items-center gap-4 p-4">
        {role !== "officer" || project.submitted || project.technical_done ? (
          <p className="text-muted">
            {role !== "officer"
              ? "Only the evaluation officer can change the criteria."
              : "The report has gone to the chair, so the criteria are locked."}
          </p>
        ) : settled ? (
          <>
            <button
              className="btn-main"
              disabled={busy}
              onClick={async () => {
                if (await act("POST", "check", { limit })) router.push(go("evaluation"));
              }}
            >
              Check {project.bidders.length} bids
            </button>
            <p className="max-w-3xl text-muted">
              Criteria confirmed.{" "}
              <Sending project={project} what="The text of the bids marked “Read”" cost={project.cost.findings} />{" "}
              <Link href={go("files")} className="text-brand underline">
                Change which AI reads
              </Link>
            </p>
          </>
        ) : (
          <>
            <button className="btn-main" disabled={busy || kept === 0} onClick={confirm}>
              Confirm {kept} criteria
            </button>
            <p className="max-w-3xl text-muted">
              Suggested by the AI. Untick what doesn&apos;t matter, correct what is wrong, and add what is missing.
              {Object.keys(project.findings).length > 0 && " Changing the criteria clears the results."}
            </p>
          </>
        )}
      </section>
      {project.tender_source === "shared" && (
        <Notice>
          No tender document was added, so these come from the form the bids have in common. Check them carefully: a
          bidder&apos;s own words may have slipped in.
        </Notice>
      )}
      {missed > 0 && (
        <Notice>
          The AI suggested nothing for {missed} numbered {missed === 1 ? "part" : "parts"} of the tender that{" "}
          {missed === 1 ? "asks" : "ask"} the bidder something, so the program added {missed === 1 ? "it" : "them"} at
          the end of the list. Correct the wording, or untick what doesn&apos;t matter. Questions inside a part can
          still be missing.
        </Notice>
      )}

      <section className="card p-4">
        <h2 className="font-bold">When bids were due</h2>
        <input
          className="field mt-1 w-full max-w-md"
          aria-label="When bids were due"
          placeholder="Not found in the tender. Type the date and time"
          value={due}
          onChange={(e) => {
            setChanged(true);
            setDue(e.target.value);
          }}
        />
        <p className="mb-4 mt-1 text-xs text-muted">Late documents and guarantee periods are judged against this.</p>
        <h2 className="font-bold">How bids are scored</h2>
        {groups.length === 0 ? (
          <p className="mt-1 text-muted">No points were found in the tender, so each criterion is simply met or not.</p>
        ) : (
          <div className="mt-2 space-y-2">
            {groups.map((g, i) => (
              <div key={i} className="flex flex-wrap items-center gap-2">
                <span className="w-5">{i + 1}.</span>
                <input
                  className="field min-w-64 flex-1"
                  aria-label={`Name of part ${i + 1}`}
                  value={g.title}
                  onChange={(e) => {
                    setChanged(true);
                    setGroups(groups.map((x, k) => (k === i ? { ...x, title: e.target.value } : x)));
                  }}
                />
                <input
                  type="number"
                  className="field w-24"
                  aria-label={`Points for part ${i + 1}`}
                  value={g.points}
                  onChange={(e) => {
                    setChanged(true);
                    setGroups(groups.map((x, k) => (k === i ? { ...x, points: Number(e.target.value) } : x)));
                  }}
                />
              </div>
            ))}
            <p>
              Total {groups.reduce((a, g) => a + g.points, 0)}.{" "}
              <label>
                Points needed to pass{" "}
                <input
                  type="number"
                  className="field w-24"
                  value={threshold}
                  onChange={(e) => {
                    setChanged(true);
                    setThreshold(e.target.value);
                  }}
                />
              </label>
            </p>
          </div>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card" aria-label="Criteria">
          <ul>{rows.filter((r) => !r.left_out).map(item)}</ul>
          <div className="p-3">
            <button className="btn" onClick={add}>
              Add a criterion
            </button>
          </div>
          {left.length > 0 && (
            <details className="border-t border-line">
              <summary className="cursor-pointer px-3 py-2 font-semibold">
                Left out by the AI: {left.length}. Look through them once
              </summary>
              <p className="px-3 pb-2 text-muted">
                These repeat another entry, or are not something a bid can show. Tick any that should count.
              </p>
              <ul>{left.map(item)}</ul>
            </details>
          )}
        </section>
        <section className="card sticky top-4 h-[80vh] overflow-hidden" aria-label="Tender page">
          <Viewer project={project} quotes={quote ? [quote] : []} selected={quote} />
        </section>
      </div>
    </Page>
  );
}
