import { expect, test } from "vitest";
import { shortRupees } from "@/lib/format";
import { breakEven, estimate, parse, PRESETS, sensitivity } from "@/lib/roi";

const [large, state, careful] = PRESETS.map((p) => p.inputs);

test("US-19.1 the presets give the published results", () => {
  // docs/08-roi-model.md: manual, assisted, benefit, cost, net, ROI %, payback, officer-days
  const expected = [
    [270, 58.5, 30456000, 4800000, 25656000, 535, 1.9, 3172.5],
    [48, 17, 992000, 1600000, -608000, -38, 19.4, 155],
    [80, 40, 2400000, 2400000, 0, 0, 12, 300],
  ];
  [large, state, careful].forEach((i, n) => {
    const r = estimate(i);
    const got = [r.manual, r.assisted, r.benefit, r.cost, r.net, Math.round(r.roi! * 100)];
    [...got, Math.round(r.payback! * 10) / 10, r.officerDays].forEach((v, k) =>
      expect(v).toBeCloseTo(expected[n][k], 5),
    );
  });
});

test("US-19.1 the sensitivity matches the published ranges, in crore", () => {
  const s = sensitivity(large);
  const range = Object.fromEntries(s.map((x) => [x.id, Math.round(x.range / 1e5) / 100]));
  expect(s[0].id).toBe("hours");
  expect(range).toMatchObject({ hours: 2.33, reviewers: 1.88, bids: 1.88, rate: 1.83, price: 0.29 });
  expect(s[0].low).toBeGreaterThan(0);
});

test("break-even is the first number of tenders that covers the cost", () => {
  for (const i of [large, careful, { ...large, minimum: 0 }]) {
    const n = breakEven(i)!;
    expect(estimate({ ...i, tenders: n }).net).toBeGreaterThanOrEqual(-1e-6);
    if (n > 1) expect(estimate({ ...i, tenders: n - 1 }).net).toBeLessThan(0);
  }
  expect(breakEven(state)).toBeNull();
});

test("nothing is divided by zero, and bad input is named", () => {
  const none = estimate({ ...large, price: 0, minimum: 0 });
  expect(none.roi).toBeNull();
  expect(estimate({ ...large, minutes: 600 }).payback).toBeNull();
  const typed = Object.fromEntries(Object.entries(large).map(([k, v]) => [k, String(v)])) as Parameters<
    typeof parse
  >[0];
  expect(parse(typed)).toEqual({ inputs: large, wrong: [] });
  expect(parse({ ...typed, bids: "", hours: "-1", rate: "x", coverage: "120" }).wrong.sort()).toEqual([
    "bids",
    "coverage",
    "hours",
    "rate",
  ]);
});

test("amounts are shown in lakh and crore", () => {
  expect([25656000, -608000, 40000, 0, -0.2, 9999999].map(shortRupees)).toEqual([
    "₹2.57 crore",
    "−₹6.08 lakh",
    "₹40,000",
    "₹0",
    "₹0",
    "₹1 crore",
  ]);
});
