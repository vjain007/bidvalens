import { expect, test } from "vitest";
import {
  decided,
  limitFor,
  position,
  suggested,
  total,
  type Project,
  type ReadStatus,
  type Scoring,
  type UploadEntry,
} from "@/lib/upload";

const at = "2026-12-27T00:00:00+00:00";
const scoring: Scoring = {
  title: "",
  number: "",
  scheme: "points",
  threshold: 80,
  groups: [
    { title: "A", points: 60 },
    { title: "B", points: 40 },
  ],
};
const points = (group: number, value: number): UploadEntry => ({
  at,
  type: "points",
  bidder: "X",
  group,
  points: value,
});

test("the latest decision counts, and confirming the criteria starts afresh", () => {
  const log: UploadEntry[] = [points(1, 50), points(1, 55.25), points(2, 30.5)];
  expect(total(scoring, decided(log).points, "X")).toBe(85.75);
  expect(decided([...log, { at, type: "criteria_confirmed", count: 2 }]).points).toEqual({});
});

test("there is no total until every part has points; zero is a score", () => {
  expect(total(scoring, decided([points(1, 50)]).points, "X")).toBeNull();
  expect(total(scoring, decided([points(1, 0), points(2, 0)]).points, "X")).toBe(0);
});

test("the spending limit leaves room above the estimate but is capped", () => {
  expect(limitFor(0.01)).toBe(0.05);
  expect(limitFor(0.4)).toBe(0.6);
  expect(limitFor(50)).toBe(5);
});

const found = (status: ReadStatus) => ({ status, answer: "", gap: "No figure", why: "", evidence: [], lost_quotes: 0 });
const rule = (id: string, kind: "fact" | "judgement") =>
  ({
    id,
    section: id,
    title: `Rule ${id}`,
    kind,
    group: null,
    include: true,
  }) as unknown as Project["criteria"][number];
const tender = (log: UploadEntry[]) =>
  ({
    bidders: ["X"],
    criteria: [rule("1", "fact"), rule("2", "fact"), rule("3", "judgement")],
    findings: { X: { "1": found("FOUND"), "2": found("GAP"), "3": found("FOUND") } },
    scoring: { ...scoring, groups: [] },
    log,
  }) as unknown as Project;

test("only clear facts can be accepted together; quality is judged one by one", () => {
  const at = position(tender([]));
  expect(at.undecided.length).toBe(3);
  expect(at.clear.map((x) => x.c.id)).toEqual(["1"]);
});

test("the recommendation follows the decisions and gives the reason", () => {
  const decide = (criterion: string, status: ReadStatus): UploadEntry => ({
    at,
    type: "finding",
    bidder: "X",
    criterion,
    suggested: "GAP",
    status,
    reason: "",
  });
  const failed = tender([decide("2", "GAP")]);
  expect(suggested(failed, position(failed), "X")).toEqual({ qualifies: false, reason: "2 Rule 2: No figure" });
  const passed = tender([decide("2", "GAP"), decide("2", "FOUND")]);
  expect(suggested(passed, position(passed), "X").qualifies).toBe(true);
});
