import { day, rupees } from "./format";
import type {
  Action,
  Bid,
  Bundle,
  CriterionId,
  Decision,
  Entry,
  Finding,
  Findings,
  Reply,
  Role,
  Tender,
} from "./types";

/** Demo time starts a week after the bids were opened. */
export const START = "2026-11-23T10:00:00Z";
export const REPLY_DAYS = 7;

export interface Clarification {
  items: CriterionId[];
  letter: string;
  sentAt: string;
  dueAt: string;
  status: "waiting" | "replied" | "no_reply";
  refused: string[];
}

export interface State {
  now: string;
  confirmed: boolean;
  c1Limit: number | null;
  decisions: Record<string, Decision & { at: string; by: Entry["by"] }>;
  earlier: Record<string, (Decision & { at: string; by: Entry["by"] })[]>;
  clarifications: Record<string, Clarification>;
  updated: Record<string, true>;
  approvedAt: string | null;
  opened: string[] | null;
  declines: Record<string, true>;
}

export const key = (bid: string, criterion: string) => `${bid}/${criterion}`;

function plusDays(iso: string, days: number) {
  return new Date(Date.parse(iso) + days * 86_400_000).toISOString();
}

/** Work out the current position from the full list of entries. */
export function derive(log: Entry[]): State {
  const s: State = {
    now: START,
    confirmed: false,
    c1Limit: null,
    decisions: {},
    earlier: {},
    clarifications: {},
    updated: {},
    approvedAt: null,
    opened: null,
    declines: {},
  };
  const replace = (k: string) => {
    if (s.decisions[k]) (s.earlier[k] ??= []).push(s.decisions[k]);
    delete s.decisions[k];
  };
  for (const e of log) {
    s.now = e.type === "advance_clock" ? plusDays(e.at, e.days) : e.at;
    switch (e.type) {
      case "confirm_criteria":
        if (s.c1Limit !== null && s.c1Limit !== e.c1Limit)
          for (const k of Object.keys(s.decisions)) if (k.endsWith("/C1")) replace(k);
        s.confirmed = true;
        s.c1Limit = e.c1Limit;
        break;
      case "reopen_criteria":
        s.confirmed = false;
        break;
      case "decide": {
        const k = key(e.bid, e.criterion);
        replace(k);
        s.decisions[k] = { outcome: e.outcome, kind: e.kind, reason: e.reason, note: e.note, at: e.at, by: e.by };
        break;
      }
      case "bulk_accept":
        for (const i of e.items) {
          const reason = "Accepted with other high-confidence findings";
          s.decisions[key(i.bid, i.criterion)] = { outcome: "MEETS", kind: "accept", reason, at: e.at, by: e.by };
        }
        break;
      case "send_clarification":
        s.clarifications[e.bid] = {
          items: e.items,
          letter: e.letter,
          sentAt: e.at,
          dueAt: plusDays(e.at, e.days),
          status: "waiting",
          refused: [],
        };
        for (const c of e.items) replace(key(e.bid, c));
        break;
      case "reply_received":
        s.clarifications[e.bid] = { ...s.clarifications[e.bid], status: "replied", refused: e.refused };
        for (const c of e.updated) {
          replace(key(e.bid, c));
          s.updated[key(e.bid, c)] = true;
        }
        break;
      case "no_reply":
        s.clarifications[e.bid] = { ...s.clarifications[e.bid], status: "no_reply" };
        break;
      case "approve_report":
        s.approvedAt = e.at;
        break;
      case "open_prices":
        s.opened = e.bids;
        break;
      case "decline":
        if (e.declined) s.declines[key(e.bid, e.preference)] = true;
        else delete s.declines[key(e.bid, e.preference)];
        break;
    }
  }
  return s;
}

/** Who may do what, and when. Returns the reason if it is not allowed. */
export function refusal(s: State, role: Role, a: Action): string | null {
  if (a.type === "advance_clock") return null;
  if (role === "auditor") return "The auditor can read everything but change nothing.";
  if (a.type === "approve_report" || a.type === "open_prices") {
    if (role !== "chair") return "Only the committee chair can do this.";
    if (a.type === "approve_report") return s.approvedAt ? "The report is already approved." : null;
    if (s.opened) return "Price bids are already open.";
    return s.approvedAt ? null : "Price bids stay sealed until the technical report is approved.";
  }
  if (a.type === "no_reply") return null;
  if (role !== "officer") return "Only the evaluation officer can do this.";
  if (a.type === "decline") return s.opened ? null : "Price bids are not open yet.";
  if (s.approvedAt) return "Technical decisions were locked when the report was approved.";
  if (a.type === "confirm_criteria" || a.type === "reopen_criteria") return null;
  if (!s.confirmed) return "Confirm the evaluation criteria first.";
  if (a.type === "decide") {
    if (!a.reason.trim()) return "Choose a reason.";
    if (s.clarifications[a.bid]?.status === "waiting" && s.clarifications[a.bid].items.includes(a.criterion))
      return "Waiting for the bidder's reply.";
  }
  if (a.type === "send_clarification" && s.clarifications[a.bid])
    return "A clarification was already sent to this bidder.";
  return null;
}

/** C1 is a plain average, so correcting its limit can be applied here without running the pipeline again. */
export function withLimit(f: Finding, limit: number, published: number): Finding {
  if (limit === published || f.suggested === "MISSING") return f;
  const years = new Map<string, number>();
  for (const e of f.evidence)
    if (e.field === "turnover" && e.period && !years.has(e.period)) years.set(e.period, Number(e.value));
  if (!years.size) return f;
  const total = [...years.values()].reduce((a, b) => a + b, 0);
  const suggested = total >= limit * years.size ? "PASS" : "FAIL";
  const steps = [...f.steps.filter((x) => !x.startsWith("Required")), `Required: at least ${rupees(limit)}`];
  const reason = suggested === "PASS" ? "Average turnover meets the limit" : "Average turnover is below the limit";
  if (f.status === "NEEDS_REVIEW") {
    const uncertain =
      f.suggested === "NEEDS_REVIEW"
        ? f.reason
        : `Uncertain reading. Best estimate: ${reason[0].toLowerCase()}${reason.slice(1)}`;
    return { ...f, suggested: f.suggested === "NEEDS_REVIEW" ? f.suggested : suggested, reason: uncertain, steps };
  }
  return { ...f, status: suggested, suggested, reason, steps, can_clarify: false };
}

export function findingOf(
  b: Bundle,
  s: State,
  bid: Bid,
  criterion: CriterionId,
  replies: Record<string, Reply>,
): Finding {
  const after = s.updated[key(bid.bid, criterion)] ? replies[bid.bid]?.findings[criterion] : undefined;
  const f = after ?? bid.findings[criterion];
  const published = Number(b.tender.criteria.find((c) => c.id === "C1")!.params.threshold);
  return criterion === "C1" ? withLimit(f, s.c1Limit ?? published, published) : f;
}

/** Criteria whose result changed after an accepted reply. */
export function changedBy(before: Findings, reply: Reply, asked: CriterionId[]): CriterionId[] {
  return asked.filter((c) => {
    const [a, b] = [before[c], reply.findings[c]];
    return a.status !== b.status || a.reason !== b.reason;
  });
}

export type BidResult = "open" | "qualified" | "not_qualified";

export function resultOf(s: State, bid: Bid): BidResult {
  const all = Object.keys(bid.findings).map((c) => s.decisions[key(bid.bid, c)]);
  if (all.some((d) => !d)) return "open";
  return all.every((d) => d!.outcome === "MEETS") ? "qualified" : "not_qualified";
}

export function progress(b: Bundle, s: State) {
  const total = b.bids.length * b.tender.criteria.length;
  return { total, decided: Object.keys(s.decisions).length };
}

export function stage(b: Bundle, s: State): { index: number; label: string } {
  const p = progress(b, s);
  if (s.opened) return { index: 4, label: "Comparing prices" };
  if (s.approvedAt) return { index: 3, label: "Ready to open price bids" };
  if (p.decided === p.total) return { index: 2, label: "Technical report ready for approval" };
  return s.confirmed ? { index: 1, label: "Technical evaluation" } : { index: 0, label: "Criteria to be confirmed" };
}

const ASK: Record<CriterionId, (f: Finding) => string> = {
  C1: (f) =>
    f.status === "MISSING"
      ? `${f.reason.replace("No turnover evidence for", "The audited accounts for")} were not found in your bid. Please submit the audited financial statements for that year.`
      : "The turnover figures in your audited accounts and your chartered accountant's certificate could not be read clearly or do not agree. Please explain the difference, with reference to the documents already submitted.",
  C2: (f) =>
    f.status === "MISSING"
      ? "Your bid lists a supply order, but its completion certificate was not found. Please submit the certificate issued by the purchaser for that same order."
      : "Please confirm the product description, quantity and completion date of the supply orders already submitted in your bid.",
  C3: () => "Please confirm the net worth shown in the audited accounts for FY 2025-26 already submitted.",
  C4: () =>
    "The ISO 9001 certificate in your bid was not found, could not be read or had expired on the bid due date. If a certificate valid on that date had been issued, please submit it.",
  C5: () => "Please submit a clear copy of the bank guarantee already submitted for the Earnest Money Deposit.",
  C6: () => "Please submit a clear copy of the signature page of the Integrity Pact already submitted.",
  C7: () => "The signed declaration that your firm is not debarred was not found. Please submit it.",
  C8: () => "The manufacturer's authorisation, valid on the bid due date, was not found. Please submit it.",
};

export function draftLetter(t: Tender, bid: Bid, items: { id: CriterionId; finding: Finding }[], now: string): string {
  const clause = (id: string) => t.criteria.find((c) => c.id === id)!;
  return [
    `To: ${bid.name} (Bid ${bid.bid})`,
    `Tender: ${t.number}, ${t.title}`,
    `Date: ${day(now)}`,
    "",
    "Dear Sir or Madam,",
    "",
    "While examining your techno-commercial bid, we need the following:",
    "",
    ...items.map((i, n) => `${n + 1}. ${clause(i.id).name} (${clause(i.id).clause}). ${ASK[i.id](i.finding)}`),
    "",
    `Please reply by ${day(plusDays(now, REPLY_DAYS))}.`,
    "",
    "Any document you send must relate to facts that existed before the bid due date. No change in the price or substance of your bid is sought, offered or permitted, and new orders or experience not named in your bid cannot be considered.",
    "",
    "Yours faithfully,",
    "Evaluation Officer",
    t.buyer.name,
  ].join("\n");
}

export const NOT_ACCEPTED = "Checked against the page and not acceptable";
export const OVERRIDE_REASONS = [
  "The document was read wrongly",
  "The evidence is in another document",
  "The evidence does not relate to this requirement",
  "The committee's judgement differs",
  "The document is not acceptable under the tender",
  "No satisfactory reply to the clarification",
];

export function describe(e: Entry, name: (bid: string) => string): string {
  switch (e.type) {
    case "confirm_criteria":
      return `Confirmed the evaluation criteria. C1 limit ${rupees(e.c1Limit)}`;
    case "reopen_criteria":
      return "Reopened the evaluation criteria for correction";
    case "decide": {
      const verb = {
        accept: "Accepted the finding",
        override: "Overrode the finding",
        review: "Decided the review item",
      }[e.kind];
      const note = e.note ? ` (${e.note})` : "";
      return `${verb}: ${e.outcome === "MEETS" ? "Meets" : "Does not meet"}. Reason: ${e.reason}${note}`;
    }
    case "bulk_accept":
      return `Accepted ${e.items.length} high-confidence "Meets" findings together`;
    case "send_clarification":
      return `Sent a clarification about ${e.items.join(", ")}. Reply due in ${e.days} days`;
    case "reply_received":
      return e.refused.length
        ? "Reply received. New evidence was refused as a material change"
        : `Reply received. Findings updated: ${e.updated.join(", ") || "none"}`;
    case "no_reply":
      return "Clarification deadline passed without a reply";
    case "advance_clock":
      return `Demo clock moved forward ${e.days} ${e.days === 1 ? "day" : "days"}`;
    case "approve_report":
      return `Approved the technical report: ${e.qualified.length} qualified, ${e.notQualified.length} not qualified. Technical decisions locked`;
    case "open_prices":
      return `Opened ${e.bids.length} price bids. All others stay sealed`;
    case "decline":
      return `${name(e.bid)} ${e.declined ? "declined" : "agreed"} to match the L1 price (${e.preference === "mse" ? "small enterprise share" : "local supplier share"})`;
  }
}
