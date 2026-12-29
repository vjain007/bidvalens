"use client";

import Link from "next/link";
import { useState } from "react";
import { Notice, Page } from "@/components/ui";
import { sampleMarks } from "@/lib/demo";
import { checksOf, totalMarks } from "@/lib/logic";
import { useStore } from "@/lib/store";
import type { Bid, Marks, QualityRules } from "@/lib/types";

export default function MarksPage() {
  const { bundle, state } = useStore();
  const { award } = bundle.tender;
  if (award.method === "L1")
    return (
      <Page title="Quality marks">
        <Notice>This tender is decided on price alone, so no quality marks are given.</Notice>
      </Page>
    );
  const undecided = bundle.bids.filter((b) => checksOf(state, b) === "open");
  if (!state.confirmed || undecided.length)
    return (
      <Page title="Quality marks">
        <Notice tone="warn">
          Finish checking the bids first. Only bidders who pass the checks are marked.{" "}
          <Link className="font-semibold text-brand underline" href={state.confirmed ? "/matrix/" : "/setup/"}>
            {state.confirmed ? `Go to the ${undecided.length} unfinished bids` : "Go to criteria"}
          </Link>
        </Notice>
      </Page>
    );
  const bids = bundle.bids.filter((b) => checksOf(state, b) === "qualified");
  return <MarkSheet key={bids.map((b) => b.bid).join()} bids={bids} rules={award} />;
}

const valid = (text: string, max: number) => /^\d+(\.5)?$/.test(text) && Number(text) <= max;

function MarkSheet({ bids, rules }: { bids: Bid[]; rules: QualityRules }) {
  const { bundle, state, act, can, fileUrl } = useStore();
  const complete = bids.every((b) => state.marks?.[b.bid]);
  const start: Record<string, Marks> = {
    ...sampleMarks(bundle, (bid) => bids.some((b) => b.bid === bid)),
    ...state.marks,
  };
  const [text, setText] = useState(() =>
    Object.fromEntries(bids.flatMap((b) => rules.marks.map((m) => [`${b.bid}/${m.id}`, String(start[b.bid][m.id])]))),
  );
  const [editing, setEditing] = useState(!complete);
  const [message, setMessage] = useState<string | null>(null);
  const marksOf = (b: Bid): Marks =>
    Object.fromEntries(rules.marks.map((m) => [m.id, Number(text[`${b.bid}/${m.id}`])]));
  const good = bids.every((b) => rules.marks.every((m) => valid(text[`${b.bid}/${m.id}`], m.max)));
  const action = { type: "confirm_marks", marks: Object.fromEntries(bids.map((b) => [b.bid, marksOf(b)])) } as const;
  const locked = can(action);
  const open = editing && !locked;
  const below = good ? bids.filter((b) => totalMarks(marksOf(b)) < rules.minimum_marks) : [];
  return (
    <Page
      title="Quality marks"
      intro={`Judge each proposal on the items published in the tender. A bid needs at least ${rules.minimum_marks} of 100.`}
      actions={
        open ? (
          <button
            className="btn-main"
            data-guide="marks"
            disabled={!good}
            onClick={() => {
              const error = act(action);
              setMessage(error);
              if (!error) setEditing(false);
            }}
          >
            Confirm marks
          </button>
        ) : (
          <button className="btn" disabled={!!locked} title={locked ?? undefined} onClick={() => setEditing(true)}>
            Change marks
          </button>
        )
      }
    >
      {locked ? (
        <Notice>{locked}</Notice>
      ) : open ? (
        <Notice>
          <strong>These are sample marks and notes, written as if by the committee.</strong> The AI had no part in them.
          Open a proposal to judge for yourself, and change any mark.
        </Notice>
      ) : (
        <Notice>Marks confirmed.</Notice>
      )}
      {below.length > 0 && (
        <Notice tone="warn">
          {below.map((b) => (
            <p key={b.bid}>
              <strong>
                {b.bid} {b.name}
              </strong>{" "}
              has {totalMarks(marksOf(b))} marks, {rules.minimum_marks - totalMarks(marksOf(b))} below the minimum. It
              {open ? " will not" : " does not"} go further, and its price {open ? "will stay" : "stays"} sealed.
            </p>
          ))}
        </Notice>
      )}
      {message && (
        <p role="alert" className="text-fails">
          {message}
        </p>
      )}
      <div className="card overflow-x-auto">
        <table className="grid-table">
          <thead>
            <tr>
              <th>Bidder</th>
              {rules.marks.map((m) => (
                <th key={m.id}>
                  {m.name}
                  <span className="block font-normal">out of {m.max}</span>
                </th>
              ))}
              <th>
                Total<span className="block font-normal">out of 100</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {bids.map((b) => {
              const total = totalMarks(marksOf(b));
              const proposal = b.documents.find((d) => d.type === "technical_proposal");
              return (
                <tr key={b.bid} data-testid={`marks-${b.bid}`}>
                  <td className="min-w-44">
                    <strong>{b.bid}</strong> {b.name}
                    {proposal && (
                      <a
                        className="mt-1 block text-brand underline"
                        href={fileUrl(b.bid, proposal.file)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open the proposal
                      </a>
                    )}
                  </td>
                  {rules.marks.map((m) => {
                    const k = `${b.bid}/${m.id}`;
                    const ok = valid(text[k], m.max);
                    return (
                      <td key={m.id} className="min-w-44">
                        <input
                          className="field w-20"
                          inputMode="decimal"
                          aria-label={`${b.bid} ${m.name}`}
                          aria-invalid={!ok}
                          disabled={!open}
                          value={text[k]}
                          onChange={(e) => setText({ ...text, [k]: e.target.value.trim() })}
                        />
                        {!ok && <span className="block text-fails">Enter 0 to {m.max}.</span>}
                        <span className="mt-1 block text-muted">{bundle.committee?.[b.bid]?.[m.id]?.note}</span>
                      </td>
                    );
                  })}
                  <td className={`text-base font-bold ${total < rules.minimum_marks ? "text-fails" : "text-meets"}`}>
                    {Number.isFinite(total) ? total : "–"}
                    <span className="block text-xs">
                      {total >= rules.minimum_marks ? "Goes on" : "Below the minimum"}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Page>
  );
}
