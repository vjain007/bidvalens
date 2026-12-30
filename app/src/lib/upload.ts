/** Types and calls for testing your own tender. Works only with the local program (python -m upload). */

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
  groups: { title: string; points: number }[];
}
export type UploadEntry = { at: string } & (
  | { type: "criteria_suggested" | "criteria_confirmed"; count: number }
  | { type: "bids_checked"; bidders: number; criteria: number }
  | {
      type: "finding";
      bidder: string;
      criterion: string;
      suggested: ReadStatus;
      status: ReadStatus;
      reason: string;
    }
  | { type: "points"; bidder: string; group: number; points: number }
  | { type: "technical_done"; qualified: string[]; reasons: Record<string, string> }
);
export interface Project {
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
  log: UploadEntry[];
  job: { step: string; done: number; total: number; finished: boolean; error: string | null } | null;
  spent: number;
  cost: { model: string; criteria: number; findings: number };
}

export const READ_LABEL: Record<ReadStatus, string> = {
  FOUND: "Answered",
  GAP: "Gap",
  NOT_FOUND: "Not found",
  CHECK: "Check",
};

export async function call<T = Project>(method: string, path: string, body?: unknown): Promise<T> {
  const raw = body instanceof Blob;
  const response = await fetch(`/api/${path}`, {
    method,
    headers: method === "GET" ? {} : { "X-BidVaLens": "1" },
    body: body === undefined ? undefined : raw ? body : JSON.stringify(body),
  });
  const reply = await response.json().catch(() => null);
  if (!response.ok || reply === null) throw new Error(reply?.error ?? "The program on this computer did not answer");
  return reply as T;
}

export interface Decided {
  findings: Record<string, { status: ReadStatus; reason: string }>;
  points: Record<string, number>;
}

/** The latest decision for each finding and part. Confirming the criteria again starts the decisions afresh. */
export function decided(log: UploadEntry[]): Decided {
  const out: Decided = { findings: {}, points: {} };
  for (const e of log) {
    if (e.type === "criteria_confirmed") {
      out.findings = {};
      out.points = {};
    } else if (e.type === "finding")
      out.findings[`${e.bidder}/${e.criterion}`] = { status: e.status, reason: e.reason };
    else if (e.type === "points") out.points[`${e.bidder}/${e.group}`] = e.points;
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
