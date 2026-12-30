"use client";

import { useState } from "react";
import { OUTCOME_LABEL } from "@/lib/format";
import { NOT_ACCEPTED, OVERRIDE_REASONS } from "@/lib/logic";
import type { Outcome } from "@/lib/types";

/** The officer's own decision, with a reason. Used for the sample and the uploaded tenders. */
export function Decide({
  review,
  start,
  onSave,
  onCancel,
}: {
  review: boolean;
  start: Outcome | null;
  onSave: (outcome: Outcome, reason: string, note: string) => void;
  onCancel?: () => void;
}) {
  const [outcome, setOutcome] = useState<Outcome | null>(start);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  const reasons = review
    ? ["Checked against the page and found correct", NOT_ACCEPTED, ...OVERRIDE_REASONS]
    : OVERRIDE_REASONS;
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (outcome && reason) onSave(outcome, reason, note.trim());
      }}
    >
      <fieldset>
        <legend className="mb-1">{review ? "The reading is not certain. What do you decide?" : "Your decision"}</legend>
        <div className="flex gap-4">
          {(["MEETS", "NOT_MET"] as const).map((o) => (
            <label key={o} className="flex items-center gap-1.5">
              <input type="radio" name="outcome" checked={outcome === o} onChange={() => setOutcome(o)} />
              {OUTCOME_LABEL[o]}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block">
        Reason (required)
        <select className="field mt-1 w-full" value={reason} onChange={(e) => setReason(e.target.value)}>
          <option value="">Choose a reason</option>
          {reasons.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </label>
      <label className="block">
        Note (optional)
        <textarea
          className="field mt-1 w-full"
          rows={2}
          maxLength={500}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>
      {tried && (!outcome || !reason) && (
        <p role="alert" className="text-fails">
          {outcome ? "Choose a reason before saving." : "Choose Meets or Does not meet."}
        </p>
      )}
      <div className="flex gap-2">
        <button className="btn-main">Save decision</button>
        {onCancel && (
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
