import { expect, test } from "vitest";
import { decided, limitFor, total, type Scoring, type UploadEntry } from "@/lib/upload";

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
