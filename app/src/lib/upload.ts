/** Types and calls for testing your own tender. Works only with the local program (python -m upload). */

import { STATUS_LABEL } from "./format";
import type { Outcome, Role, SentEmail, Status } from "./types";

export type ReadStatus = "FOUND" | "GAP" | "NOT_FOUND" | "CHECK";
export type FileRole = "read" | "price" | "skip";

export interface UploadFile {
  id: string;
  bidder: string | null;
  name: string;
  size: number;
  role: FileRole;
  reason: string;
  pages: number | null;
  scanned: number;
  warnings: string[];
}
export interface UploadCriterion {
  id: string;
  section: string;
  title: string;
  requirement: string;
  kind: "fact" | "judgement";
  group: number | null;
  quote: string;
  file: string | null;
  page: number | null;
  box: [number, number, number, number] | null;
  checked: boolean;
  include: boolean;
  /** Added by the program because the AI's list had nothing for this numbered part of the tender. */
  added?: boolean;
  /** Unticked by the AI: a repeat of another entry, or not something a bid can show. */
  left_out?: { why: "repeat" | "not_in_bid"; of: string | null };
  /** Past works of a minimum size, any one of which is enough. Code compares them. */
  options?: { count: number; each: string }[];
}
export interface Quote {
  file: string;
  page: number;
  quote: string;
  box: [number, number, number, number] | null;
}
export interface UploadFinding {
  status: ReadStatus;
  answer: string;
  gap: string;
  why: string;
  evidence: Quote[];
  lost_quotes: number;
}
export interface Scoring {
  title: string;
  number: string;
  scheme: "points" | "pass_fail";
  threshold: number | null;
  /** When bids had to arrive, as printed. Missing on tenders read before this was asked for. */
  due?: string;
  groups: { title: string; points: number }[];
}
export interface Recommendation {
  qualified: string[];
  reasons: Record<string, string>;
}
/** `by` is missing on entries recorded before people were named. */
export type UploadEntry = { at: string; by?: Role } & (
  | { type: "criteria_confirmed"; count: number }
  | { type: "criteria_suggested"; count: number; ai?: AiChoice; model?: string }
  | { type: "bids_checked"; bidders: number; criteria: number; ai?: AiChoice; model?: string }
  | {
      type: "finding";
      bidder: string;
      criterion: string;
      suggested: ReadStatus;
      status: ReadStatus;
      reason: string;
      together?: boolean;
    }
  | { type: "points"; bidder: string; group: number; points: number }
  | { type: "letter"; bidder: string; items: string[]; letter: string; email: Omit<SentEmail, "inbox"> | null }
  | { type: "reply"; bidder: string; text: string; files: string[] }
  | ({ type: "submitted" | "technical_done" } & Recommendation)
  | { type: "returned"; reason: string }
  | { type: "prices_opened"; bidders: string[] }
  | { type: "price_settled"; bidder: string; accepted: boolean; value?: number; unit?: PriceUnit; reason: string }
  | { type: "reset"; entries: number }
  | { type: "awarded"; bidder: string | null; lowest: boolean; reason: string }
);
export type Entry<T extends UploadEntry["type"]> = UploadEntry & { type: T };
export type AiChoice = "openai" | "open" | "local";
/** The three choices of AI, in the words the screens use. */
export const AI: Record<AiChoice, { title: string; to: string; where: string; note: string }> = {
  openai: {
    title: "OpenAI (closed source)",
    to: "OpenAI",
    where: "The text of the documents goes to OpenAI.",
    note: "The only one tested with BidVaLens so far. Paid.",
  },
  open: {
    title: "Open source, at a hosting company",
    to: "the hosting company you set up",
    where: "The text of the documents goes to the company that runs the model.",
    note: "You can change the company and keep the same model. Paid. Not tested yet.",
  },
  local: {
    title: "Open source, on this computer",
    to: "this computer",
    where: "Nothing leaves this computer.",
    note: "Free, but slow without a strong graphics card, and small models miss more. Not tested yet.",
  },
};

export interface Project {
  ai: AiChoice;
  id: string;
  name: string;
  created: string;
  files: UploadFile[];
  bidders: string[];
  tender_source: "files" | "shared" | null;
  scoring: Scoring | null;
  criteria: UploadCriterion[];
  confirmed: boolean;
  findings: Record<string, Record<string, UploadFinding>>;
  technical_done: boolean;
  qualified: string[];
  /** The officer's recommendation, while the chair has it. */
  submitted: Recommendation | null;
  opened: boolean;
  log: UploadEntry[];
  job: { step: string; done: number; total: number; finished: boolean; error: string | null } | null;
  spent: number;
  cost: { model: string; criteria: number; findings: number };
}

/** The same words and colours as the sample tenders. */
export const AS_STATUS: Record<ReadStatus, Status> = {
  FOUND: "PASS",
  GAP: "FAIL",
  NOT_FOUND: "MISSING",
  CHECK: "NEEDS_REVIEW",
};
export const outcomeOf = (s: ReadStatus): Outcome => (s === "FOUND" ? "MEETS" : "NOT_MET");
/** Quality is for people to judge, so there the AI only says that an answer exists. */
export const readLabel = (s: ReadStatus, c: Pick<UploadCriterion, "kind">) =>
  s === "FOUND" && c.kind === "judgement" ? "Answered" : STATUS_LABEL[AS_STATUS[s]];

export async function call<T = Project>(method: string, path: string, body?: unknown): Promise<T> {
  const raw = body instanceof Blob;
  const response = await fetch(`/api/${path}`, {
    method,
    headers: method === "GET" ? {} : { "X-BidVaLens": "1" },
    body: body === undefined ? undefined : raw ? body : JSON.stringify(body),
  });
  const reply = await response.json().catch(() => null);
  if (!response.ok || reply === null) throw new Error(reply?.error ?? "The program behind this page did not answer");
  return reply as T;
}

export interface Decided {
  findings: Record<string, { status: ReadStatus; reason: string; at: string; by?: Role }>;
  points: Record<string, number>;
  /** The latest letter to each bidder, and the answer if it came. */
  letters: Record<string, { letter: Entry<"letter">; reply?: Entry<"reply"> }>;
}

/** The latest decision for each finding and part. Confirming the criteria again starts the decisions afresh. */
export function decided(log: UploadEntry[]): Decided {
  const out: Decided = { findings: {}, points: {}, letters: {} };
  for (const e of log) {
    if (e.type === "criteria_confirmed") {
      out.findings = {};
      out.points = {};
      out.letters = {};
    } else if (e.type === "finding")
      out.findings[`${e.bidder}/${e.criterion}`] = { status: e.status, reason: e.reason, at: e.at, by: e.by };
    else if (e.type === "points") out.points[`${e.bidder}/${e.group}`] = e.points;
    else if (e.type === "letter") out.letters[e.bidder] = { letter: e };
    else if (e.type === "reply" && out.letters[e.bidder]) out.letters[e.bidder].reply = e;
  }
  return out;
}

/** A bidder's total, or null while any part still has no points. */
export function total(scoring: Scoring, points: Record<string, number>, bidder: string): number | null {
  const given = scoring.groups.map((_, i) => points[`${bidder}/${i + 1}`]);
  if (!given.length || given.some((p) => p === undefined)) return null;
  return Math.round(given.reduce((a, b) => a + b, 0) * 100) / 100;
}

/** The most a step may spend: half as much again as the estimate, so an honest run is not cut off. */
export const limitFor = (estimate: number) => Math.min(5, Math.max(0.05, Math.ceil(estimate * 150) / 100));
export const dollars = (n: number) => `$${n.toFixed(2)}`;

/** How many checks the AI did on an uploaded tender, and how many came back answered. */
export function workOfUpload(p: Pick<Project, "findings">) {
  const all = Object.values(p.findings).flatMap((b) => Object.values(b));
  return { checks: all.length, clear: all.filter((f) => f.status === "FOUND").length };
}

export interface PriceTotals {
  /** `adds_up`: this total equals the file's own subtotals. `worked_out`: code multiplied quantity by rate to get it. */
  totals: {
    label: string;
    shown: string;
    page: number;
    value: number;
    unit: PriceUnit;
    adds_up: boolean;
    worked_out: boolean;
  }[];
  /** null: fewer than two totals, so there is nothing to compare. */
  agree: boolean | null;
  /** How far apart two totals are, and the line of the file that is exactly as large. */
  gap: { value: number; unit: PriceUnit; same_as: string } | null;
}
export type PriceUnit = "crore" | "lakh" | "";
/** The tender's own words on totals that do not agree. */
export interface TenderRule {
  file: string;
  page: number;
  quote: string;
}

export const rupees = (value: number, unit: PriceUnit) =>
  Math.round(value * { crore: 1e7, lakh: 1e5, "": 1 }[unit] * 100) / 100;
export const amount = (value: number, unit: PriceUnit) =>
  `${value.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}${unit && ` ${unit}`}`;

/** Asked before a reset, which cannot be undone. */
export const askReset = (name: string) =>
  confirm(
    `Reset "${name}"? Your files stay and need not be read again. The criteria, results, decisions and log are cleared. This cannot be undone.\n\nThis is for practice: a real tender cannot be restarted.`,
  );

/** The chair's settled price for each bidder, and the final result. */
export function priced(log: UploadEntry[]) {
  const settled: Record<string, Entry<"price_settled">> = {};
  let result: Entry<"awarded"> | undefined;
  for (const e of log) {
    if (e.type === "price_settled") settled[e.bidder] = e;
    else if (e.type === "awarded") result = e;
  }
  return { settled, result };
}

export function draftPriceLetter(
  p: Project,
  bidder: string,
  totals: PriceTotals["totals"],
  best: PriceTotals["totals"][number],
  rule: TenderRule | null,
): string {
  return [
    `To: ${bidder}`,
    `Tender: ${[p.scoring?.number, p.scoring?.title].filter(Boolean).join(", ") || p.name}`,
    "",
    "Dear Sir or Madam,",
    "",
    best.worked_out ? "Your price bid states this total:" : "Your price bid states more than one total:",
    ...totals.filter((t) => !t.worked_out).map((t) => `- ${amount(t.value, t.unit)} (${t.label})`),
    "",
    `The ${best.worked_out ? "quantities and unit rates in your price bid come" : "subtotals in your price bid add up"} to ${amount(best.value, best.unit)}. We therefore intend to read your price as ${amount(best.value, best.unit)}.`,
    ...(rule ? ["", `The tender says: “${rule.quote}”`] : []),
    "",
    "Please confirm in writing by the date given that you accept this. No other change to your price or bid is asked for or allowed. If you do not accept, your bid may be rejected.",
    "",
    "Yours faithfully,",
    "Committee Chair",
  ].join("\n");
}

/** Everything the screens need to know about an uploaded tender, worked out from its log. */
export function position(p: Project) {
  const criteria = p.criteria.filter((c) => c.include);
  const bidders = p.bidders.filter((b) => p.findings[b]);
  const made = decided(p.log);
  const cells = bidders.flatMap((bidder) => criteria.map((c) => ({ bidder, c, f: p.findings[bidder][c.id] })));
  const undecided = cells.filter((x) => !made.findings[`${x.bidder}/${x.c.id}`]);
  /** Safe to accept together: the AI is clear, and no person has to judge the quality one by one. */
  const clear = undecided.filter((x) => x.f?.status === "FOUND" && (x.c.kind === "fact" || x.c.group !== null));
  const unmarked = p.scoring?.groups.length ? bidders.filter((b) => total(p.scoring!, made.points, b) === null) : [];
  return { criteria, bidders, made, cells, undecided, clear, unmarked, checked: bidders.length > 0 };
}
export type Position = ReturnType<typeof position>;

/** What the decisions say about one bidder. The officer can still recommend something else. */
export function suggested(p: Project, at: Position, bidder: string): { qualifies: boolean; reason: string } {
  const failed = at.cells
    .filter((x) => x.bidder === bidder)
    .map(({ c, f }) => ({ c, f, d: at.made.findings[`${bidder}/${c.id}`] }))
    .filter(({ d }) => d && d.status !== "FOUND")
    .map(({ c, f, d }) =>
      `${c.section} ${c.title}: ${(d!.status === f.status && f.gap) || d!.reason || f.gap || "not found in the bid"}`.trim(),
    );
  const sum = p.scoring?.groups.length ? total(p.scoring, at.made.points, bidder) : null;
  const needed = p.scoring?.threshold ?? null;
  if (sum !== null && needed !== null && sum < needed) failed.push(`Quality marks: ${sum}, below the ${needed} needed`);
  return { qualifies: !failed.length, reason: failed.join("; ").slice(0, 1000) };
}

/** Log entries of real work carry the real time, shown on this computer's clock. */
export const when = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const usedAi = (e: { ai?: AiChoice; model?: string }) => (e.ai ? `. ${AI[e.ai].title}, model ${e.model}` : "");

/** One log entry, in words. */
export function describeEntry(e: UploadEntry, p: Project): string {
  const title = (id: string) => p.criteria.find((c) => c.id === id)?.title ?? id;
  switch (e.type) {
    case "criteria_suggested":
      return `The AI suggested ${e.count} criteria${usedAi(e)}`;
    case "criteria_confirmed":
      return `Confirmed ${e.count} criteria`;
    case "bids_checked":
      return `The AI checked ${e.bidders} bids against ${e.criteria} criteria${usedAi(e)}`;
    case "finding":
      return `${title(e.criterion)}: ${STATUS_LABEL[AS_STATUS[e.status]]}. ${
        e.status === e.suggested
          ? `Agreed with the AI${e.together ? ", accepted together with other clear results" : ""}`
          : `Changed from the AI's “${STATUS_LABEL[AS_STATUS[e.suggested]]}”`
      }${e.reason ? `. ${e.reason}` : ""}`;
    case "points":
      return `Gave ${e.points} marks for ${p.scoring?.groups[e.group - 1]?.title ?? `part ${e.group}`}`;
    case "letter":
      return `Asked to clarify: ${e.items.map(title).join(", ")}${e.email ? `. Emailed to ${e.email.to}` : ""}`;
    case "reply":
      return `Reply recorded: ${e.text.slice(0, 200) || "(no text)"}`;
    case "submitted":
      return `Sent the report to the chair: ${e.qualified.length} qualified, ${Object.keys(e.reasons).length} not`;
    case "returned":
      return `Returned the report: ${e.reason}`;
    case "technical_done":
      return `Approved the technical report: ${e.qualified.length} qualified, ${Object.keys(e.reasons).length} not`;
    case "prices_opened":
      return `Opened the prices of ${e.bidders.join(", ") || "nobody"}`;
    case "price_settled":
      return e.accepted
        ? `Settled the price at ${amount(e.value!, e.unit!)}. ${e.reason}`
        : `Rejected the bid. ${e.reason}`;
    case "reset":
      return `Reset the tender to try again. ${e.entries} earlier entries were removed`;
    case "awarded":
      return `${e.bidder ? `Recommended ${e.bidder} for award${e.lowest ? ", the lowest valid price" : ""}` : "Recommended nobody"}${e.reason ? `. ${e.reason}` : ""}`;
  }
}

export function draftUploadLetter(p: Project, bidder: string, ids: string[]): string {
  const ask = (id: string) => {
    const c = p.criteria.find((x) => x.id === id)!;
    const f = p.findings[bidder][id];
    return `${c.title}${c.section ? ` (${c.section})` : ""}. Asked for: ${c.requirement} What we found: ${f.gap || f.why || "nothing in your bid deals with this"}.`;
  };
  return [
    `To: ${bidder}`,
    `Tender: ${[p.scoring?.number, p.scoring?.title].filter(Boolean).join(", ") || p.name}`,
    `Date: ${new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`,
    "",
    "Dear Sir or Madam,",
    "",
    "While examining your bid, we need the following:",
    "",
    ...ids.map((id, n) => `${n + 1}. ${ask(id)}`),
    "",
    "Any document you send must relate to facts that existed before the bid due date. No change in the price or substance of your bid is sought, offered or permitted, and new experience not named in your bid cannot be considered.",
    "",
    "Yours faithfully,",
    "Evaluation Officer",
  ].join("\n");
}
