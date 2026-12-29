import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { parse } from "yaml";
import { allocate, type Offer } from "@/lib/ranking";
import type { Tender } from "@/lib/types";

const tender = parse(readFileSync("../data/config/T1.yaml", "utf8")) as Tender;
const rules = tender.preferences!;
interface Examples {
  bidders: Record<string, [number, boolean, boolean]>;
  examples: { quantity: number; small_accept: string; local_accept: string; award: Record<string, number> }[];
}
const { bidders, examples }: Examples = JSON.parse(readFileSync("../data/config/preference-examples.json", "utf8"));
const offer = (
  bid: string,
  price: number,
  category = "large",
  localContent = 60,
  activity = "manufacturing",
): Offer => ({ bid, price, category, activity, localContent });

describe("US-14 ranking and preferences", () => {
  test.each(examples)("US-14.5 official example $award", (e) => {
    const offers = Object.entries(bidders).map(([k, [p, small, local]]) =>
      offer(k, p, small ? "small" : "large", local ? 60 : 30),
    );
    const got = allocate(
      offers,
      e.quantity,
      rules,
      (bid, p) => !(p === "mse" ? e.small_accept : e.local_accept).includes(bid),
    );
    expect(got!.allocation).toEqual(e.award);
  });

  test("US-14.6 medium firms and traders get no small-enterprise share", () => {
    const got = allocate(
      [offer("A", 100), offer("B", 105, "medium"), offer("C", 106, "small", 60, "trading")],
      2400,
      rules,
    );
    expect(got!.allocation).toEqual({ A: 2400 });
  });

  test("US-15.2 quantities always add up", () => {
    const offers = [
      offer("A", 100, "large", 30),
      ...[1, 2, 3].map((i) => offer(`S${i}`, 110, "small", 10)),
      offer("B", 119),
    ];
    for (let q = 1; q < 60; q++) {
      const got = Object.values(allocate(offers, q, rules)!.allocation);
      expect(got.reduce((a, b) => a + b)).toBe(q);
      expect(Math.min(...got)).toBeGreaterThanOrEqual(0);
    }
  });

  test("no offers", () => expect(allocate([], 10, rules)).toBeNull());
});
