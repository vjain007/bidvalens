import { changedBy, draftLetter, key, NOT_ACCEPTED, REPLY_DAYS } from "./logic";
import type { Action, Bundle, CriterionId, Finding, Reply, Role } from "./types";

/** A presenter's shortcut: the decisions a careful officer would make, so later screens can be shown quickly. */
const ASK: [string, CriterionId][] = [
  ["B01", "C1"],
  ["B07", "C1"],
  ["B08", "C7"],
  ["B12", "C8"],
  ["B22", "C4"],
  ["B28", "C2"],
  ["B35", "C2"],
];
const JUDGEMENT = NOT_ACCEPTED;
const NOT_MET: Record<string, string> = {
  "B10/C2": "Cast iron valves are not comparable in material",
  "B17/C2": "Butterfly valves are not comparable in construction",
  "B28/C2": "Ball valves are not comparable, and the new order cannot be considered",
  "B23/C1": "On the audited accounts the average is below the limit",
  "B26/C1": "On the audited accounts the average is below the limit",
  "B34/C2": "The quantities supplied are below the requirement",
};

export async function finishReview(b: Bundle, loadReply: (bid: string) => Promise<Reply | null>) {
  const steps: [Role, Action][] = [];
  const officer = (a: Action) => steps.push(["officer", a]);
  const limit = Number(b.tender.criteria.find((c) => c.id === "C1")!.params.threshold);
  officer({ type: "confirm_criteria", c1Limit: limit });
  const replaced: Record<string, Finding> = {};
  for (const [bid, criterion] of ASK) {
    const who = b.bids.find((x) => x.bid === bid)!;
    const finding = who.findings[criterion];
    const letter = draftLetter(b.tender, who, [{ id: criterion, finding }], "2026-11-23T10:00:00Z");
    officer({ type: "send_clarification", bid, items: [criterion], letter, days: REPLY_DAYS });
  }
  for (const [bid, criterion] of ASK) {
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
  return steps;
}
