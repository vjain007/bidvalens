import type { CriterionId, Status } from "./types";

/** Counts made by `pipeline/evals/quality.py`. Nothing here is typed in by hand. */
export interface Tally {
  findings: number;
  decided: number;
  right: number;
  review: number;
  passes: number;
  false_passes: number;
  fails: number;
  false_fails: number;
  expected_review: number;
  expected_review_sent: number;
  cited: number;
  cited_right: number;
}
export interface Pair {
  name: string;
  ai: Tally;
  simple: Tally;
}
export interface Quality {
  model: string;
  bids: number;
  target: number;
  ai: Tally;
  simple: Tally;
  after_fixes: Tally;
  energy: Tally & { bids: number };
  outcomes: { want: Status; got: Status; count: number }[];
  criteria: (Pair & { id: CriterionId })[];
  cases: (Pair & { bids: number })[];
  confidence: { level: "high" | "medium" | "low"; total: number; right: number }[];
  mistakes: {
    bid: string;
    criterion: CriterionId;
    said: Status;
    correct: Status;
    file: string;
    page: number;
    read: string;
    cause: string;
  }[];
  outside: { what: string; reports: number; decided: number; matching: number; review: number };
}

export const percent = (top: number, bottom: number) =>
  bottom ? `${((100 * top) / bottom).toFixed(1).replace(".0", "")}%` : "–";
export const wrong = (t: Tally) => t.decided - t.right;
/** Whether a rule reached the target when the AI decided. */
export const reached = (t: Tally, target: number) => t.right >= target * t.decided;

export const CODE = "https://github.com/vjain007/bidvalens";
export const docUrl = (name: string) => `${CODE}/blob/main/docs/${name}`;
