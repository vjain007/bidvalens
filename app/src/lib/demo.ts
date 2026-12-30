import {
  breachOpen,
  changedBy,
  derive,
  draftLetter,
  findingOf,
  INTEGRITY_REASONS,
  integrityLetter,
  key,
  limitOf,
  NOT_ACCEPTED,
  REPLY_DAYS,
  startOf,
  type State,
} from "./logic";
import type { Action, Bundle, CriterionId, Marks, Reply, Role } from "./types";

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

type Steps = [Role, Action][];

/** Fill in every check that is still open, keeping what the visitor has done. Each step is marked as a sample. */
export async function finishChecks(b: Bundle, s: State, loadReply: (bid: string) => Promise<Reply | null>) {
  const steps: Steps = [];
  const add = (a: Action) => steps.push(["officer", { ...a, demo: true }]);
  const open = (bid: string, criterion: CriterionId) => !s.decisions[key(bid, criterion)];

  const waiting = new Map(
    Object.entries(s.clarifications)
      .filter(([, c]) => c.status === "waiting")
      .map(([bid, c]) => [bid, c.items]),
  );
  for (const [bid, criterion] of ASK[b.tender.id]) {
    if (s.clarifications[bid] || !open(bid, criterion)) continue;
    const who = b.bids.find((x) => x.bid === bid)!;
    const letter = draftLetter(b.tender, who, [{ id: criterion, finding: who.findings[criterion] }], s.now);
    add({ type: "send_clarification", bid, items: [criterion], letter, days: REPLY_DAYS });
    waiting.set(bid, [criterion]);
  }
  for (const who of b.bids.filter((x) => breachOpen(s, x, b.tender))) {
    const { bid } = who;
    if (!s.integrity[bid]) add({ type: "ask_integrity", bid, letter: integrityLetter(b.tender, who, s.now) });
    if (!s.integrity[bid]?.replied) add({ type: "integrity_reply", bid });
    add({ type: "decide_integrity", bid, accept: false, reason: INTEGRITY_REASONS.reject[0] });
  }

  const replies: Record<string, Reply> = {};
  const updated = { ...s.updated };
  for (const bid of new Set([...waiting.keys(), ...Object.keys(updated).map((k) => k.split("/")[0])])) {
    const reply = await loadReply(bid);
    if (!reply) continue;
    replies[bid] = reply;
    const asked = waiting.get(bid);
    if (!asked) continue;
    const before = b.bids.find((x) => x.bid === bid)!.findings;
    const changed = reply.refused.length ? [] : changedBy(before, reply, asked);
    add({ type: "reply_received", bid, updated: changed, refused: reply.refused.map((r) => r.file) });
    for (const c of changed) updated[key(bid, c)] = true;
    waiting.delete(bid);
  }
  if (waiting.size) add({ type: "advance_clock", days: REPLY_DAYS + 1 });

  const together: { bid: string; criterion: CriterionId }[] = [];
  for (const bid of b.bids)
    for (const { id: criterion } of b.tender.criteria) {
      if (!open(bid.bid, criterion)) continue;
      const k = key(bid.bid, criterion);
      const f = findingOf(b, { ...s, updated }, bid, criterion, replies);
      const base = { type: "decide", bid: bid.bid, criterion, ai: f.status } as const;
      if (f.status === "PASS" && f.confidence === "high") together.push({ bid: bid.bid, criterion });
      else if (f.status === "NEEDS_REVIEW")
        add(
          NOT_MET[k]
            ? { ...base, kind: "review", outcome: "NOT_MET", reason: JUDGEMENT, note: NOT_MET[k] }
            : { ...base, kind: "review", outcome: "MEETS", reason: "Checked against the page and found correct" },
        );
      else add({ ...base, kind: "accept", outcome: f.status === "PASS" ? "MEETS" : "NOT_MET", reason: f.reason });
    }
  if (together.length) add({ type: "bulk_accept", items: together });
  return steps;
}

/** The whole technical review from the start, for a presenter. */
export async function finishReview(b: Bundle, loadReply: (bid: string) => Promise<Reply | null>) {
  const average = limitOf(b.tender);
  const start = derive([], startOf(b.tender));
  const steps: Steps = [
    [
      "officer",
      { type: "confirm_criteria", c1Limit: Number(average.params.threshold), criterion: average.id, demo: true },
    ],
    ...(await finishChecks(b, start, loadReply)),
  ];
  if (b.committee) {
    const failed = new Set(steps.flatMap(([, a]) => (a.type === "decide" && a.outcome === "NOT_MET" ? [a.bid] : [])));
    const marks = sampleMarks(b, (bid) => !failed.has(bid));
    steps.push(["officer", { type: "confirm_marks", marks, demo: true }]);
  }
  return steps;
}
