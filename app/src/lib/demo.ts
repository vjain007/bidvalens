import {
  changedBy,
  draftLetter,
  hiddenText,
  INTEGRITY_REASONS,
  integrityLetter,
  key,
  limitOf,
  NOT_ACCEPTED,
  REPLY_DAYS,
  startOf,
} from "./logic";
import type { Action, Bundle, CriterionId, Finding, Marks, Reply, Role } from "./types";

/** A presenter's shortcut: the decisions a careful officer would make, so later screens can be shown quickly. */
const ASK: Record<string, [string, CriterionId][]> = {
  T1: [
    ["B01", "C1"],
    ["B07", "C1"],
    ["B08", "C7"],
    ["B12", "C8"],
    ["B22", "C4"],
    ["B28", "C2"],
    ["B35", "C2"],
  ],
  T2: [["B06", "C1"]],
};
const JUDGEMENT = NOT_ACCEPTED;
/** T1 only: T2 has no findings that need judgement. */
const NOT_MET: Record<string, string> = {
  "B10/C2": "Cast iron valves are not comparable in material",
  "B17/C2": "Butterfly valves are not comparable in construction",
  "B28/C2": "Ball valves are not comparable, and the new order cannot be considered",
  "B23/C1": "On the audited accounts the average is below the limit",
  "B26/C1": "On the audited accounts the average is below the limit",
  "B34/C2": "The quantities supplied are below the requirement",
};

/** The committee's invented marks, for the bids still in the running. */
export function sampleMarks(b: Bundle, include: (bid: string) => boolean): Record<string, Marks> {
  return Object.fromEntries(
    Object.entries(b.committee ?? {})
      .filter(([bid]) => include(bid))
      .map(([bid, items]) => [bid, Object.fromEntries(Object.entries(items).map(([id, x]) => [id, x.mark]))]),
  );
}

export async function finishReview(b: Bundle, loadReply: (bid: string) => Promise<Reply | null>) {
  const steps: [Role, Action][] = [];
  const officer = (a: Action) => steps.push(["officer", a]);
  const asks = ASK[b.tender.id];
  const average = limitOf(b.tender);
  officer({ type: "confirm_criteria", c1Limit: Number(average.params.threshold), criterion: average.id });
  const replaced: Record<string, Finding> = {};
  for (const [bid, criterion] of asks) {
    const who = b.bids.find((x) => x.bid === bid)!;
    const finding = who.findings[criterion];
    const letter = draftLetter(b.tender, who, [{ id: criterion, finding }], startOf(b.tender));
    officer({ type: "send_clarification", bid, items: [criterion], letter, days: REPLY_DAYS });
  }
  const planted = b.bids.filter((bid) => hiddenText(b.tender, bid));
  for (const bid of planted)
    officer({ type: "ask_integrity", bid: bid.bid, letter: integrityLetter(b.tender, bid, startOf(b.tender)) });
  for (const { bid } of planted) {
    officer({ type: "integrity_reply", bid });
    officer({ type: "decide_integrity", bid, accept: false, reason: INTEGRITY_REASONS.reject[0] });
  }
  for (const [bid, criterion] of asks) {
    const reply = await loadReply(bid);
    if (!reply) continue;
    const before = b.bids.find((x) => x.bid === bid)!.findings;
    const updated = reply.refused.length ? [] : changedBy(before, reply, [criterion]);
    officer({ type: "reply_received", bid, updated, refused: reply.refused.map((r) => r.file) });
    for (const c of updated) replaced[key(bid, c)] = reply.findings[c];
  }
  officer({ type: "advance_clock", days: REPLY_DAYS + 1 });
  const together: { bid: string; criterion: CriterionId }[] = [];
  for (const bid of b.bids)
    for (const { id: criterion } of b.tender.criteria) {
      const k = key(bid.bid, criterion);
      const f = replaced[k] ?? bid.findings[criterion];
      const base = { type: "decide", bid: bid.bid, criterion, ai: f.status } as const;
      if (f.status === "PASS" && f.confidence === "high") together.push({ bid: bid.bid, criterion });
      else if (f.status === "NEEDS_REVIEW")
        officer(
          NOT_MET[k]
            ? { ...base, kind: "review", outcome: "NOT_MET", reason: JUDGEMENT, note: NOT_MET[k] }
            : { ...base, kind: "review", outcome: "MEETS", reason: "Checked against the page and found correct" },
        );
      else officer({ ...base, kind: "accept", outcome: f.status === "PASS" ? "MEETS" : "NOT_MET", reason: f.reason });
    }
  officer({ type: "bulk_accept", items: together });
  if (b.committee) {
    const failed = new Set(steps.flatMap(([, a]) => (a.type === "decide" && a.outcome === "NOT_MET" ? [a.bid] : [])));
    officer({ type: "confirm_marks", marks: sampleMarks(b, (bid) => !failed.has(bid)) });
  }
  return steps;
}
