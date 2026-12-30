"use client";

import { useState } from "react";
import { whoIs } from "@/lib/access";
import { moment } from "@/lib/format";
import { hiddenText, INTEGRITY_REASONS, integrityLetter } from "@/lib/logic";
import { useStore } from "@/lib/store";
import type { Bid } from "@/lib/types";
import { Sources } from "./sources";
import { Notice } from "./ui";

/** A bid with text planted to steer an AI: ask the bidder, hear the answer, then keep or reject the bid. */
export function SecurityCase({ bid }: { bid: Bid }) {
  const { bundle, state, act, can, fileUrl } = useStore();
  const rules = bundle.tender.integrity!;
  const found = hiddenText(bundle.tender, bid)!;
  const c = state.integrity[bid.bid];
  const [again, setAgain] = useState(false);
  const [reject, setReject] = useState<boolean | null>(null);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const ask = { type: "ask_integrity", bid: bid.bid, letter: "" } as const;
  const letter = c?.letter ?? integrityLetter(bundle.tender, bid, state.now);
  const blocked = can(c ? { type: "decide_integrity", bid: bid.bid, accept: false, reason: "-" } : ask);
  return (
    <section className="card space-y-3 border-fails p-4" aria-label="Security breach" data-guide="security">
      <h2 className="text-base font-bold text-fails">Security breach: hidden text aimed at the AI</h2>
      <p>
        <a
          className="text-brand underline"
          href={`${fileUrl(bid.bid, found.file!)}#page=${found.page}`}
          target="_blank"
          rel="noreferrer"
        >
          {found.file}, page {found.page}
        </a>
        , invisible to a reader: “{found.text}”
      </p>
      <p className="text-muted">It was ignored and changed no finding. You decide what happens to the bid.</p>
      <Sources items={rules.sources} />
      {!c ? (
        <>
          <details>
            <summary className="font-semibold text-brand">Read the letter to the bidder</summary>
            <p className="mt-1 whitespace-pre-wrap rounded border border-line p-3">{letter}</p>
          </details>
          {!blocked && (
            <button className="btn-main" onClick={() => setMessage(act({ ...ask, letter }))}>
              Ask the bidder to explain
            </button>
          )}
        </>
      ) : !c.replied ? (
        <>
          <p>Explanation asked for on {moment(c.askedAt)}.</p>
          {!blocked || blocked.startsWith("Wait") ? (
            <button className="btn-main" onClick={() => setMessage(act({ type: "integrity_reply", bid: bid.bid }))}>
              Simulate the bidder&apos;s explanation
            </button>
          ) : null}
        </>
      ) : (
        <p>
          <strong>The bidder&apos;s explanation:</strong> “{rules.replies[bid.bid]}”
        </p>
      )}
      {[...(c?.earlier ?? []), ...(c?.decision ? [c.decision] : [])].map((d, i, all) => (
        <Notice key={i} tone={i < all.length - 1 ? undefined : d.accept ? "warn" : "stop"}>
          <strong>
            {i < all.length - 1 && "Earlier: "}
            {d.accept ? "Kept in the evaluation" : "Rejected for a security breach"}.
          </strong>{" "}
          {d.reason}
          {d.note && `. ${d.note}`}
          <span className="block text-xs text-muted">
            {whoIs(d.by)}, {moment(d.at)}
          </span>
        </Notice>
      ))}
      {c?.replied &&
        !blocked &&
        (c.decision && !again ? (
          <button className="btn" onClick={() => setAgain(true)}>
            Change this decision
          </button>
        ) : (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (reject === null || !reason) return setMessage("Choose what happens to the bid, and a reason.");
              const error = act({ type: "decide_integrity", bid: bid.bid, accept: !reject, reason, note: note.trim() });
              setMessage(error);
              if (!error) {
                setAgain(false);
                setReject(null);
                setReason("");
                setNote("");
              }
            }}
          >
            <fieldset className="flex flex-wrap gap-4">
              <legend className="mb-1">What happens to this bid?</legend>
              {([true, false] as const).map((r) => (
                <label key={String(r)} className="flex items-center gap-1.5">
                  <input
                    type="radio"
                    name="security"
                    checked={reject === r}
                    onChange={() => {
                      setReject(r);
                      setReason("");
                    }}
                  />
                  {r ? "Reject for a security breach" : "Keep in the evaluation"}
                </label>
              ))}
            </fieldset>
            <label className="block">
              Reason for this step (required)
              <select className="field mt-1 w-full" value={reason} onChange={(e) => setReason(e.target.value)}>
                <option value="">{reject === null ? "Choose reject or keep first" : "Choose a reason"}</option>
                {(reject === null ? [] : INTEGRITY_REASONS[reject ? "reject" : "keep"]).map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </label>
            <label className="block">
              Note on the breach (optional)
              <input
                className="field mt-1 w-full"
                maxLength={500}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
            <button className="btn-main">Save security decision</button>
          </form>
        ))}
      {blocked && !blocked.startsWith("Wait") && <p className="text-muted">{blocked}</p>}
      {message && (
        <p role="alert" className="text-fails">
          {message}
        </p>
      )}
    </section>
  );
}
