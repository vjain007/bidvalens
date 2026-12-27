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
  params: Record<string, unknown>;
  clarify: Record<"MISSING" | "FAIL" | "NEEDS_REVIEW", boolean>;
}

export interface PreferenceRules {
  mse: {
    margin_percent: number;
    share_percent: number;
    distribution: "equal" | "lowest_only";
    categories: string[];
    activities: string[];
  };
  local_content: { margin_percent: number; share_percent: number; class_1_min_percent: number };
}

export interface Tender {
  id: string;
  number: string;
  title: string;
  buyer: { name: string; short: string; address: string };
  quantity: number;
  unit: string;
  estimated_value: number;
  dates: Record<"published" | "pre_bid" | "corrigendum" | "due" | "bid_valid_until", string>;
  as_issued: { due: string; c1_threshold: number; clause_c1: string };
  criteria: Criterion[];
  preferences: PreferenceRules;
}

export interface Bundle {
  tender: Tender;
  bids: Bid[];
  replies: string[];
  model: string;
  threshold: number;
}

export interface Price {
  bid: string;
  unit_price: number | null;
}

export type Outcome = "MEETS" | "NOT_MET";

export interface Decision {
  outcome: Outcome;
  kind: "accept" | "override" | "review";
  reason: string;
  note?: string;
}

/** Everything a person does is one of these. The state of the tender is always worked out from the list. */
export type Action =
  | { type: "confirm_criteria"; c1Limit: number }
  | { type: "reopen_criteria" }
  | ({ type: "decide"; bid: string; criterion: CriterionId; ai: Status } & Decision)
  | { type: "bulk_accept"; items: { bid: string; criterion: CriterionId }[] }
  | { type: "send_clarification"; bid: string; items: CriterionId[]; letter: string; days: number }
  | { type: "reply_received"; bid: string; updated: CriterionId[]; refused: string[] }
  | { type: "no_reply"; bid: string }
  | { type: "advance_clock"; days: number }
  | { type: "approve_report"; qualified: string[]; notQualified: string[] }
  | { type: "open_prices"; bids: string[] }
  | { type: "decline"; bid: string; preference: "mse" | "local_content"; declined: boolean };

export type Entry = Action & { id: number; at: string; by: Role | "system" };
