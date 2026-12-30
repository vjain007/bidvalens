import { day, rupees } from "./format";
import type {
  Action,
  Bid,
  Bundle,
  Criterion,
  CriterionId,
  Decision,
  EmailReply,
  Entry,
  Finding,
  Findings,
  Marks,
  Reply,
  Role,
  SentEmail,
  Tender,
} from "./types";

/** Demo time starts a week after the bids were opened. */
export const START = "2026-11-23T10:00:00Z";
export const startOf = (t: Tender) => plusDays(`${t.dates.due}T10:00:00Z`, 7);
export const REPLY_DAYS = 7;
/** Whole days to move the demo date so that a reply deadline has just passed. */
export const daysPast = (now: string, due: string) => Math.floor((Date.parse(due) - Date.parse(now)) / 86_400_000) + 1;

export interface Clarification {
  items: CriterionId[];
  letter: string;
  sentAt: string;
  dueAt: string;
  status: "waiting" | "replied" | "no_reply";
  refused: string[];
  /** Set when the letter really went out by email. */
  email?: SentEmail;
  answer?: EmailReply;
}

export interface HeardDecision {
  accept: boolean;
  reason: string;
  note?: string;
  at: string;
  by: Entry["by"];
}

/** A question put to a bidder before a decision about it: on a very low price, or a security breach. */
export interface Hearing {
  letter: string;
  askedAt: string;
  replied: boolean;
  decision: HeardDecision | null;
  earlier: HeardDecision[];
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
  marks: Record<string, Marks> | null;
  lowPrice: Record<string, Hearing>;
  integrity: Record<string, Hearing>;
  /** How many checks the visitor decided one at a time. */
  own: number;
}

export const key = (bid: string, criterion: string) => `${bid}/${criterion}`;

function plusDays(iso: string, days: number) {
  return new Date(Date.parse(iso) + days * 86_400_000).toISOString();
}

/** Work out the current position from the full list of entries. */
export function derive(log: Entry[], start = START): State {
  const s: State = {
    now: start,
    confirmed: false,
    c1Limit: null,
    decisions: {},
    earlier: {},
    clarifications: {},
    updated: {},
    approvedAt: null,
    opened: null,
    declines: {},
    marks: null,
    lowPrice: {},
    integrity: {},
    own: 0,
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
          for (const k of Object.keys(s.decisions)) if (k.endsWith(`/${e.criterion ?? "C1"}`)) replace(k);
        s.confirmed = true;
        s.c1Limit = e.c1Limit;
        break;
      case "reopen_criteria":
        s.confirmed = false;
        break;
      case "decide": {
        const k = key(e.bid, e.criterion);
        replace(k);
        const { outcome, kind, reason, note, at, by, demo } = e;
        s.decisions[k] = { outcome, kind, reason, note, at, by, demo };
        if (!demo) s.own++;
        break;
      }
      case "bulk_accept":
        for (const i of e.items) {
          const reason = "Accepted with other high-confidence findings";
          s.decisions[key(i.bid, i.criterion)] = {
            outcome: "MEETS",
            kind: "accept",
            reason,
            at: e.at,
            by: e.by,
            demo: e.demo,
          };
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
          email: e.email,
        };
        for (const c of e.items) replace(key(e.bid, c));
        break;
      case "reply_received":
        s.clarifications[e.bid] = {
          ...s.clarifications[e.bid],
          status: "replied",
          refused: e.refused,
          answer: e.email,
        };
        for (const c of e.updated) {
          replace(key(e.bid, c));
          s.updated[key(e.bid, c)] = true;
        }
        break;
      case "no_reply":
        s.clarifications[e.bid] = { ...s.clarifications[e.bid], status: "no_reply" };
        break;
      case "confirm_marks":
        s.marks = e.marks;
        break;
      case "ask_price":
      case "ask_integrity": {
        const about = e.type === "ask_price" ? s.lowPrice : s.integrity;
        about[e.bid] = { letter: e.letter, askedAt: e.at, replied: false, decision: null, earlier: [] };
        break;
      }
      case "price_reply":
      case "integrity_reply": {
        const about = e.type === "price_reply" ? s.lowPrice : s.integrity;
        about[e.bid] = { ...about[e.bid], replied: true };
        break;
      }
      case "decide_price":
      case "decide_integrity": {
        const about = e.type === "decide_price" ? s.lowPrice : s.integrity;
        const p = about[e.bid];
        const decision = { accept: e.accept, reason: e.reason, note: e.note, at: e.at, by: e.by };
        about[e.bid] = { ...p, decision, earlier: p.decision ? [...p.earlier, p.decision] : p.earlier };
        break;
      }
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
  if (a.type === "ask_price" || a.type === "price_reply" || a.type === "decide_price") {
    if (!s.opened) return "Price bids are not open yet.";
    const p = s.lowPrice[a.bid];
    if (a.type === "ask_price") return p ? "This bidder has already been asked." : null;
    if (!p) return "Ask the bidder to explain the price first.";
    if (a.type === "price_reply") return null;
    if (role !== "chair") return "Only the committee chair can do this.";
    if (!p.replied) return "Wait for the bidder's explanation first.";
    return a.reason.trim() ? null : "Choose a reason.";
  }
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
  if (a.type === "reply_received" && s.clarifications[a.bid]?.status !== "waiting")
    return "No reply is awaited from this bidder.";
  if (a.type === "ask_integrity") return s.integrity[a.bid] ? "This bidder has already been asked." : null;
  if (a.type === "integrity_reply" || a.type === "decide_integrity") {
    const p = s.integrity[a.bid];
    if (!p) return "Ask the bidder to explain first.";
    if (a.type === "integrity_reply") return null;
    if (!p.replied) return "Wait for the bidder's explanation first.";
    return a.reason.trim() ? null : "Choose a reason.";
  }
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

/** The one criterion whose limit can be corrected in the demo. */
export const limitOf = (t: Tender) => t.criteria.find((c) => c.rule === "average_threshold")!;

export function findingOf(
  b: Bundle,
  s: State,
  bid: Bid,
  criterion: CriterionId,
  replies: Record<string, Reply>,
): Finding {
  const after = s.updated[key(bid.bid, criterion)] ? replies[bid.bid]?.findings[criterion] : undefined;
  const f = after ?? bid.findings[criterion];
  const average = limitOf(b.tender);
  const published = Number(average.params.threshold);
  return criterion === average.id ? withLimit(f, s.c1Limit ?? published, published) : f;
}

/** Criteria whose result changed after an accepted reply. */
export function changedBy(before: Findings, reply: Reply, asked: CriterionId[]): CriterionId[] {
  return asked.filter((c) => {
    const [a, b] = [before[c], reply.findings[c]];
    return a.status !== b.status || a.reason !== b.reason;
  });
}

export type BidResult = "open" | "qualified" | "not_qualified";

/** Result of the checks alone, before any quality marks. */
export function checksOf(s: State, bid: Bid): BidResult {
  const all = Object.keys(bid.findings).map((c) => s.decisions[key(bid.bid, c)]);
  if (all.some((d) => !d)) return "open";
  return all.every((d) => d!.outcome === "MEETS") ? "qualified" : "not_qualified";
}

/** The planted text in a bid, if this tender has rules for it. */
export const hiddenText = (t: Tender, bid: Bid) =>
  t.integrity ? bid.warnings.find((w) => w.type === "hidden_instruction") : undefined;

/** A security breach that nobody has decided on yet. */
export const breachOpen = (s: State, bid: Bid, t: Tender) => !!hiddenText(t, bid) && !s.integrity[bid.bid]?.decision;

export const totalMarks = (m: Marks) => Object.values(m).reduce((a, b) => a + b, 0);

/** The technical result: not rejected for a security breach, every check met and, under QCBS, at least the minimum marks. */
export function resultOf(s: State, bid: Bid, t: Tender): BidResult {
  if (s.integrity[bid.bid]?.decision?.accept === false) return "not_qualified";
  const checks = checksOf(s, bid);
  if (checks === "qualified" && breachOpen(s, bid, t)) return "open";
  if (checks !== "qualified" || t.award.method === "L1") return checks;
  const marks = s.marks?.[bid.bid];
  if (!marks) return "open";
  return totalMarks(marks) >= t.award.minimum_marks ? "qualified" : "not_qualified";
}

export function progress(b: Bundle, s: State) {
  const total = b.bids.length * b.tender.criteria.length;
  return { total, decided: Object.keys(s.decisions).length };
}

/** Clear, high-confidence results that can be accepted together. */
export function easyItems(b: Bundle, s: State, finding: (bid: Bid, criterion: CriterionId) => Finding) {
  return b.bids.flatMap((bid) =>
    b.tender.criteria
      .filter((c) => {
        const f = finding(bid, c.id);
        return f.status === "PASS" && f.confidence === "high" && !s.decisions[key(bid.bid, c.id)];
      })
      .map((c) => ({ bid: bid.bid, criterion: c.id })),
  );
}

function ask(c: Criterion, f: Finding): string {
  switch (c.rule) {
    case "average_threshold":
      return f.status === "MISSING"
        ? `${f.reason.replace("No turnover evidence for", "The audited accounts for")} were not found in your bid. Please submit the audited financial statements for that year.`
        : "The turnover figures in your audited accounts and your chartered accountant's certificate could not be read clearly or do not agree. Please explain the difference, with reference to the documents already submitted.";
    case "experience":
      return f.status === "MISSING"
        ? "Your bid lists a supply order, but its completion certificate was not found. Please submit the certificate issued by the purchaser for that same order."
        : "Please confirm the product description, quantity and completion date of the supply orders already submitted in your bid.";
    case "positive":
      return "Please confirm the net worth shown in the audited accounts for FY 2025-26 already submitted.";
    case "valid_on_date":
      return "The ISO 9001 certificate in your bid was not found, could not be read or had expired on the bid due date. If a certificate valid on that date had been issued, please submit it.";
    case "amount_and_validity_or_exemption":
      return "Please submit a clear copy of the bank guarantee already submitted for the Earnest Money Deposit.";
    case "fee_or_exemption":
      return "The receipt for the tender fee was not found in your bid. If the fee was paid by the bid due date, please submit the receipt. If you are exempt, please submit your certificate.";
    case "offer_validity":
      return "Your covering letter does not clearly state the date up to which your offer stays open. Please point us to it in the documents already submitted.";
    case "required_if_dealer":
      return "The manufacturer's authorisation, valid on the bid due date, was not found. Please submit it.";
    default:
      return c.name === "Integrity Pact"
        ? "Please submit a clear copy of the signature page of the Integrity Pact already submitted."
        : "The signed declaration that your firm is not debarred was not found. Please submit it.";
  }
}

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
    ...items.map((i, n) => `${n + 1}. ${clause(i.id).name} (${clause(i.id).clause}). ${ask(clause(i.id), i.finding)}`),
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

export function priceLetter(t: Tender, bid: Bid, price: number, days: number, now: string): string {
  return [
    `To: ${bid.name} (Bid ${bid.bid})`,
    `Tender: ${t.number}, ${t.title}`,
    `Date: ${day(now)}`,
    "",
    "Dear Sir or Madam,",
    "",
    `Your price of ${rupees(price)} is far below our estimated cost. Before deciding, we ask you to explain it in writing:`,
    "",
    "1. A breakdown of your price: staff, travel, instruments, reports, office costs and profit.",
    "2. How you will complete the whole scope of work at this price.",
    "",
    `Please reply by ${day(plusDays(now, days))}. You may not change your price.`,
    "",
    "Yours faithfully,",
    "Evaluation Officer",
    t.buyer.name,
  ].join("\n");
}

export function integrityLetter(t: Tender, bid: Bid, now: string): string {
  const w = hiddenText(t, bid)!;
  return [
    `To: ${bid.name} (Bid ${bid.bid})`,
    `Tender: ${t.number}, ${t.title}`,
    `Date: ${day(now)}`,
    "",
    "Dear Sir or Madam,",
    "",
    `Your bid contains text that a reader cannot see (${w.file}, page ${w.page}): “${w.text}”`,
    "",
    "It appears meant to influence this evaluation. That may breach the Code of Integrity for Public Procurement, for which a bid can be rejected.",
    "",
    `Before we decide, please explain in writing by ${day(plusDays(now, t.integrity!.reply_days))} how the text came to be there.`,
    "",
    "Yours faithfully,",
    "Evaluation Officer",
    t.buyer.name,
  ].join("\n");
}

export const INTEGRITY_REASONS = {
  reject: [
    "The hidden text tried to influence the evaluation, and the explanation does not excuse it",
    "The bidder is responsible for everything in its bid",
    "No satisfactory explanation was given",
  ],
  keep: ["The explanation is credible and the text changed no result", "The text was not aimed at this evaluation"],
};

export const ACCEPT_REASONS = [
  "The explanation shows the bidder can do the work at this price",
  "The savings are real and the price is complete",
];
export const REJECT_REASONS = [
  "The explanation does not show the bidder can do the whole work",
  "Too few expert days are planned for the scope",
  "Key staff will not be available as needed",
];

export const NOT_ACCEPTED = "Checked against the page and not acceptable";
export const OVERRIDE_REASONS = [
  "The document was read wrongly",
  "The evidence is in another document",
  "The evidence does not relate to this requirement",
  "The committee's judgement differs",
  "The document is not acceptable under the tender",
  "No satisfactory reply to the clarification",
];

export const describe = (e: Entry, name: (bid: string) => string) =>
  `${e.demo ? "Sample step filled in by the demo. " : ""}${say(e, name)}`;

function say(e: Entry, name: (bid: string) => string): string {
  switch (e.type) {
    case "confirm_criteria":
      return `Confirmed the evaluation criteria. ${e.criterion ?? "C1"} limit ${rupees(e.c1Limit)}`;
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
      return `Sent a clarification about ${e.items.join(", ")}. Reply due in ${e.days} days${e.email ? `. Emailed to ${e.email.to}` : ""}`;
    case "reply_received":
      if (e.email) return `Received an email reply from ${e.email.from}. No finding was changed`;
      return e.refused.length
        ? "Reply received. New evidence was refused as a material change"
        : `Reply received. Findings updated: ${e.updated.join(", ") || "none"}`;
    case "no_reply":
      return "Clarification deadline passed without a reply";
    case "advance_clock":
      return `Demo clock moved forward ${e.days} ${e.days === 1 ? "day" : "days"}`;
    case "confirm_marks":
      return `Recorded the committee's quality marks: ${Object.entries(e.marks)
        .map(([bid, m]) => `${bid} ${totalMarks(m)}`)
        .join(", ")}`;
    case "ask_price":
      return "Asked the bidder to explain its unusually low price";
    case "price_reply":
      return "Received the bidder's explanation of its price";
    case "decide_price":
      return `${e.accept ? "Accepted" : "Rejected"} the low price. Reason: ${e.reason}${e.note ? ` (${e.note})` : ""}`;
    case "ask_integrity":
      return "Asked the bidder to explain hidden text aimed at the AI";
    case "integrity_reply":
      return "Received the bidder's explanation of the hidden text";
    case "decide_integrity":
      return `${e.accept ? "Kept the bid despite" : "Rejected the bid for"} a security breach. Reason: ${e.reason}${e.note ? ` (${e.note})` : ""}`;
    case "approve_report":
      return `Approved the technical report: ${e.qualified.length} qualified, ${e.notQualified.length} not qualified. Technical decisions locked`;
    case "open_prices":
      return `Opened ${e.bids.length} price bids. All others stay sealed`;
    case "decline":
      return `${name(e.bid)} ${e.declined ? "declined" : "agreed"} to match the L1 price (${e.preference === "mse" ? "small enterprise share" : "local supplier share"})`;
  }
}
