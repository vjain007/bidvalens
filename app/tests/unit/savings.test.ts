import { expect, test } from "vitest";
import { DEFAULTS, saving } from "@/lib/savings";

test("US-19.1 the published example: 288 checks, 236 clear", () => {
  const s = saving({ checks: 288, clear: 236 }, DEFAULTS);
  expect(s.before).toBeCloseTo(216, 6);
  expect(s.after).toBeCloseTo(68.6, 6);
  expect(s.rupees).toBeCloseTo(176880, 4);
});

test("US-19.1 with nothing clear, only the setup time is added, so the tender costs time", () => {
  const s = saving({ checks: 10, clear: 0 }, DEFAULTS);
  expect(s.hours).toBeCloseTo(-DEFAULTS.setup, 6);
  expect(s.rupees).toBeLessThan(0);
});
