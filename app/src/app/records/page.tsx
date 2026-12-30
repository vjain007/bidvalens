"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Notice, OutcomeChip, Page, StatusChip } from "@/components/ui";
import { csv, day, download, moment, rupees, STATUS_LABEL } from "@/lib/format";
import { describe, key, resultOf, totalMarks } from "@/lib/logic";
import { whoIs } from "@/lib/access";
import { useStore } from "@/lib/store";
import type { Bid, QualityRules } from "@/lib/types";
import { lowSum, useOffers } from "@/app/report/combined";

export default function RecordsPage() {
  return (
    <Suspense>
      <Records />
    </Suspense>
  );
}

function Records() {
  const { bundle } = useStore();
  const router = useRouter();
  const wanted = useSearchParams().get("bid");
  const bid = bundle.bids.find((b) => b.bid === wanted);
  return (
    <Page
      title={bid ? "Defensibility record" : "Records and log"}
      actions={
        <>
          <label className="flex items-center gap-2">
            Show
            <select
              className="field"
              value={bid?.bid ?? ""}
              onChange={(e) => router.push(e.target.value ? `/records/?bid=${e.target.value}` : "/records/")}
            >
              <option value="">Audit log</option>
              {bundle.bids.map((b) => (
                <option key={b.bid} value={b.bid}>
                  Record for {b.bid} {b.name}
                </option>
              ))}
            </select>
          </label>
          {bid && (
            <button className="btn" onClick={() => window.print()}>
              Print or save as PDF
            </button>
          )}
        </>
      }
    >
      {bid ? <Record bid={bid} /> : <Log />}
    </Page>
  );
}

function Record({ bid }: { bid: Bid }) {
  const { bundle, state, finding, nameOf } = useStore();
  const { tender } = bundle;
  const asked = state.clarifications[bid.bid];
  const breach = state.integrity[bid.bid];
  const result = { open: "Evaluation in progress", qualified: "Qualified", not_qualified: "Not qualified" }[
    resultOf(state, bid, tender)
  ];
  return (
    <article className="card p-5">
      <header className="flex flex-wrap justify-between gap-4 border-b border-line pb-3">
        <div>
          <h2 className="text-lg font-bold">
            {bid.bid} {bid.name}
          </h2>
          <p className="text-muted">
            {tender.number}, {tender.title}. {tender.buyer.name}
          </p>
        </div>
        <div className="text-right">
          <p className="text-base font-bold">{result}</p>
          <p className="text-muted">
            {state.approvedAt ? `Approved by the chair on ${moment(state.approvedAt)}` : "Not yet approved"}
          </p>
        </div>
      </header>
      {!state.confirmed ? (
        <div className="mt-3">
          <Notice tone="warn">Results appear here once the evaluation criteria are confirmed.</Notice>
        </div>
      ) : (
        <table className="grid-table mt-2">
          <thead>
            <tr>
              <th>Criterion and clause</th>
              <th>Suggested finding</th>
              <th>Evidence</th>
              <th>Officer&apos;s decision</th>
            </tr>
          </thead>
          <tbody>
            {tender.criteria.map((c) => {
              const f = finding(bid, c.id);
              const d = state.decisions[key(bid.bid, c.id)];
              const pages = [...new Set(f.evidence.map((e) => `${e.file}, page ${e.page}`))];
              return (
                <tr key={c.id}>
                  <td>
                    <strong>
                      {c.id} {c.name}
                    </strong>
                    <span className="block text-muted">{c.clause}</span>
                  </td>
                  <td className="max-w-xs">
                    <StatusChip status={f.status} />
                    <span className="block">{f.reason}</span>
                    {state.updated[key(bid.bid, c.id)] && (
                      <span className="block text-muted">
                        After the reply. Before it: {STATUS_LABEL[bid.findings[c.id].status]}
                      </span>
                    )}
                  </td>
                  <td>
                    {pages.length ? (
                      pages.map((p) => (
                        <span key={p} className="block">
                          {p}
                        </span>
                      ))
                    ) : (
                      <span className="text-muted">None found</span>
                    )}
                  </td>
                  <td className="max-w-xs">
                    {d ? (
                      <>
                        <OutcomeChip outcome={d.outcome} />
                        <span className="block">
                          {d.reason}
                          {d.note && `. ${d.note}`}
                        </span>
                        <span className="block text-muted">
                          {d.demo ? "Sample decision filled in by the demo" : whoIs(d.by)}, {moment(d.at)}
                        </span>
                      </>
                    ) : (
                      <span className="text-muted">Not decided</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {tender.award.method === "QCBS" && state.marks?.[bid.bid] && <QualityRecord bid={bid} rules={tender.award} />}
      <div className="mt-3 space-y-1">
        {asked && (
          <p>
            <strong>Clarification:</strong> sent {day(asked.sentAt)} about {asked.items.join(", ")}.{" "}
            {
              {
                waiting: `Reply due ${day(asked.dueAt)}`,
                no_reply: "No reply by the deadline",
                replied: asked.refused.length
                  ? "The reply offered new evidence and was refused"
                  : "Reply received and checked",
              }[asked.status]
            }
            .
          </p>
        )}
        {[...(breach?.earlier ?? []), ...(breach?.decision ? [breach.decision] : [])].map((d) => (
          <p key={d.at}>
            <strong>Security breach:</strong> explanation asked for on {day(breach.askedAt)}. Bid{" "}
            {d.accept ? "kept" : "rejected"} by {whoIs(d.by)}, {moment(d.at)}: {d.reason}
            {d.note && `. ${d.note}`}.
          </p>
        ))}
        {bid.warnings.map((w, i) => (
          <p key={i}>
            <strong>Warning:</strong>{" "}
            {w.type === "related_bidders"
              ? `possible link with ${w.bid} ${nameOf(w.bid!)} (${w.shared!.join(", ").replaceAll("_", " ")})`
              : `hidden text aimed at an AI in ${w.file}, page ${w.page}. It was ignored`}
            .
          </p>
        ))}
        <p className="text-muted">
          Findings by {bundle.source}, with decisions calculated in code. Reviews are required below{" "}
          {bundle.threshold * 100}% confidence. Concept prototype with synthetic data.
        </p>
      </div>
    </article>
  );
}

function QualityRecord({ bid, rules }: { bid: Bid; rules: QualityRules }) {
  const { bundle, state } = useStore();
  const { offers, ranking, pending } = useOffers(rules);
  const marks = state.marks![bid.bid];
  const offer = offers.find((o) => o.bid === bid.bid);
  const at = ranking.findIndex((r) => r.bid === bid.bid);
  const low = state.lowPrice[bid.bid];
  return (
    <div className="mt-3 space-y-1">
      <p>
        <strong>Quality marks:</strong> {rules.marks.map((m) => `${m.name} ${marks[m.id]} of ${m.max}`).join(", ")}.
        Total {totalMarks(marks)}, minimum {rules.minimum_marks}.
      </p>
      <p>
        <strong>Price:</strong> {offer ? `${rupees(offer.price)} before tax` : "sealed"}.
      </p>
      {low && offer && (
        <p>
          <strong>Low price check:</strong>{" "}
          {lowSum(offer.price, bundle.tender.estimated_value, rules.low_price.below_estimate_percent)} Explanation asked
          for on {day(low.askedAt)}.{" "}
          {[...low.earlier, ...(low.decision ? [low.decision] : [])].map((d, i) => (
            <span key={i}>
              {d.accept ? "Accepted" : "Rejected"} by {whoIs(d.by)}, {moment(d.at)}: {d.reason}
              {d.note && `. ${d.note}`}.{" "}
            </span>
          ))}
        </p>
      )}
      {at >= 0 && (
        <p>
          <strong>Combined score:</strong> {ranking[at].technical.toFixed(2)} × {rules.technical_weight}% +{" "}
          {ranking[at].cost.toFixed(2)} × {rules.price_weight}% = {ranking[at].combined.toFixed(2)}. Rank H-{at + 1}
          {pending.length ? ", provisional" : ""}.
        </p>
      )}
    </div>
  );
}

interface Row {
  id: string;
  at: string;
  who: string;
  bid: string;
  criterion: string;
  text: string;
  ai: boolean;
}

function Log() {
  const { bundle, state, log, nameOf } = useStore();
  const [who, setWho] = useState("people");
  // The AI's findings enter the log when the criteria are first confirmed, because evaluation starts then.
  const rows: Row[] = [];
  let released = false;
  for (const e of log) {
    rows.push({
      id: String(e.id),
      at: e.at,
      who: whoIs(e.by),
      bid: "bid" in e ? e.bid : "",
      criterion: e.type === "decide" ? e.criterion : "",
      text: describe(e, nameOf),
      ai: false,
    });
    if (e.type === "confirm_criteria" && !released) {
      released = true;
      for (const b of bundle.bids)
        for (const c of bundle.tender.criteria) {
          const f = b.findings[c.id];
          rows.push({
            id: `${e.id}.${b.bid}.${c.id}`,
            at: e.at,
            who: bundle.source,
            bid: b.bid,
            criterion: c.id,
            text: `Suggested ${STATUS_LABEL[f.status]}: ${f.reason}`,
            ai: true,
          });
        }
    }
  }
  const shown = rows.filter((r) => who === "all" || (who === "ai") === r.ai).reverse();
  return (
    <>
      <div className="flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2">
          Entries by
          <select className="field" value={who} onChange={(e) => setWho(e.target.value)}>
            <option value="people">People and system</option>
            <option value="ai">Document reading</option>
            <option value="all">Everyone</option>
          </select>
        </label>
        <span className="text-muted">
          {shown.length} {shown.length === 1 ? "entry" : "entries"}, newest first.{" "}
          {state.approvedAt ? "Technical decisions are locked." : "Entries can be added but not changed."}
        </span>
        <button
          className="btn ml-auto"
          disabled={!rows.length}
          onClick={() =>
            download(
              `${bundle.tender.id}-audit-log.csv`,
              csv([
                ["Entry", "Demo time", "By", "Bid", "Criterion", "Event"],
                ...rows.map((r) => [r.id, moment(r.at), r.who, r.bid, r.criterion, r.text]),
              ]),
            )
          }
        >
          Download full log (CSV)
        </button>
      </div>
      <div className="card max-h-[70vh] overflow-auto">
        <table className="grid-table">
          <thead className="sticky top-0 bg-white">
            <tr>
              <th>Demo time</th>
              <th>By</th>
              <th>Bid</th>
              <th>Criterion</th>
              <th>Event</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap">{moment(r.at)}</td>
                <td className="whitespace-nowrap">{r.who}</td>
                <td>{r.bid}</td>
                <td>{r.criterion}</td>
                <td>{r.text}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!shown.length && (
          <p className="p-5 text-muted">
            Nothing has been recorded yet. Confirming the criteria makes the first entry.
          </p>
        )}
      </div>
    </>
  );
}
