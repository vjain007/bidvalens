export type Status = "PASS" | "FAIL" | "MISSING" | "NEEDS_REVIEW";
export type Role = "officer" | "chair" | "auditor";
export type CriterionId = string;

export interface Evidence {
  file: string;
  page: number;
  box: [number, number, number, number] | null;
  field: string;
  period: string | null;
  raw: string;
  english: string | null;
  value: unknown;
  score: number;
  alternatives: unknown[];
}

export interface Finding {
  status: Status;
  suggested: Status;
  reason: string;
  score: number;
  confidence: "high" | "medium" | "low";
  steps: string[];
  evidence: Evidence[];
  can_clarify: boolean;
}

export type Findings = Record<CriterionId, Finding>;

export interface Warning {
  type: "hidden_instruction" | "hidden_text" | "related_bidders";
  file?: string;
  page?: number;
  text?: string;
  bid?: string;
  shared?: string[];
}

export interface BidDocument {
  file: string;
  type: string;
  quality: number;
  worst_page: number;
  page_count: number;
}

export interface Bid {
  bid: string;
  name: string;
  findings: Findings;
  warnings: Warning[];
  documents: BidDocument[];
  category: string | null;
  activity: string | null;
  localContent: number | null;
}

export interface Reply {
  findings: Findings;
  refused: { file: string; reason: string }[];
  documents: BidDocument[];
}

export interface Criterion {
  id: CriterionId;
  name: string;
  rule: string;
  clause: string;
  group?: string;
  params: Record<string, unknown>;
  clarify: Record<"MISSING" | "FAIL" | "NEEDS_REVIEW", boolean>;
}

/** A document that a rule comes from: one of this tender's files, or a public address. */
export interface Source {
  name: string;
  says: string;
  file?: string;
  url?: string;
  page?: number;
}

export interface PreferenceRules {
  mse: {
    margin_percent: number;
    share_percent: number;
    distribution: "equal" | "lowest_only";
    categories: string[];
    activities: string[];
    sources: Source[];
  };
  local_content: {
    margin_percent: number;
    share_percent: number;
    class_1_min_percent: number;
    sources: Source[];
  };
}

export interface MarkItem {
  id: string;
  name: string;
  max: number;
}

export interface QualityRules {
  method: "QCBS";
  clause: string;
  technical_weight: number;
  price_weight: number;
  minimum_marks: number;
  marks: MarkItem[];
  low_price: { below_estimate_percent: number; reply_days: number };
  preferences: { name: string; note: string; sources: Source[] }[];
}

export type Marks = Record<string, number>;

export interface Explanation {
  costs: [string, number, number][];
  for: string[];
  against: string[];
}

export interface Tender {
  id: string;
  number: string;
  title: string;
  buyer: { name: string; short: string; address: string };
  about: { short: string; needs: string; winner: string };
  award: { method: "L1" } | QualityRules;
  files: { criteria: string; corrigendum?: string };
  quantity?: number;
  estimated_value: number;
  dates: Record<"published" | "pre_bid" | "due" | "bid_valid_until", string> & { corrigendum?: string };
  as_issued?: { due: string; c1_threshold: number; clause_c1: string };
  criteria: Criterion[];
  preferences?: PreferenceRules;
  /** What applies to a bid with text planted to steer an AI, with the invented bidder's answer. */
  integrity?: { reply_days: number; replies: Record<string, string>; sources: Source[] };
}

export interface Bundle {
  tender: Tender;
  bids: Bid[];
  replies: string[];
  /** Who produced the findings, as shown to people. */
  source: string;
  /** The committee's sample marks and notes, for tenders judged on quality. */
  committee: Record<string, Record<string, { mark: number; note: string }>> | null;
  threshold: number;
}

export interface Price {
  bid: string;
  /** Per valve for T1, the whole job for T2. Before tax. */
  price: number | null;
}

export type Outcome = "MEETS" | "NOT_MET";

export interface Decision {
  outcome: Outcome;
  kind: "accept" | "override" | "review";
  reason: string;
  note?: string;
  /** Filled in by the demo, not chosen by the visitor. */
  demo?: true;
}

/** A letter that really went out by email. The thread finds its reply. */
export interface SentEmail {
  to: string;
  thread: string;
  /** The code that ties a new email to this letter, such as T1-B07. */
  ref: string;
  at: string;
  /** The buyer's address, which replies go to. */
  inbox: string;
}
export interface EmailReply {
  from: string;
  at: string;
  text: string;
  files: string[];
}

/** Everything a person does is one of these. The state of the tender is always worked out from the list. */
export type Action = { demo?: true } & (
  | { type: "confirm_criteria"; c1Limit: number; criterion?: CriterionId }
  | { type: "reopen_criteria" }
  | ({ type: "decide"; bid: string; criterion: CriterionId; ai: Status } & Decision)
  | { type: "bulk_accept"; items: { bid: string; criterion: CriterionId }[] }
  | { type: "send_clarification"; bid: string; items: CriterionId[]; letter: string; days: number; email?: SentEmail }
  | { type: "reply_received"; bid: string; updated: CriterionId[]; refused: string[]; email?: EmailReply }
  | { type: "no_reply"; bid: string }
  | { type: "advance_clock"; days: number }
  | { type: "confirm_marks"; marks: Record<string, Marks> }
  | { type: "ask_price"; bid: string; letter: string }
  | { type: "price_reply"; bid: string }
  | { type: "decide_price"; bid: string; accept: boolean; reason: string; note?: string }
  | { type: "ask_integrity"; bid: string; letter: string }
  | { type: "integrity_reply"; bid: string }
  | { type: "decide_integrity"; bid: string; accept: boolean; reason: string; note?: string }
  | { type: "approve_report"; qualified: string[]; notQualified: string[] }
  | { type: "open_prices"; bids: string[] }
  | { type: "decline"; bid: string; preference: "mse" | "local_content"; declined: boolean }
);

export type Entry = Action & { id: number; at: string; by: Role | "system" };
