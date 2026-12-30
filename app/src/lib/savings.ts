import { derive, easyItems } from "./logic";
import type { Bundle } from "./types";

/** Officer time saved on each tender, in rupees. The cost of BidVaLens is left out. See docs/08-roi-model.md. */
export interface Assumptions {
  byHand: number;
  clear: number;
  setup: number;
  officers: number;
  rate: number;
}
export const DEFAULTS: Assumptions = { byHand: 15, clear: 2, setup: 6, officers: 3, rate: 1200 };

export const ASSUMPTIONS: { id: keyof Assumptions; label: string; unit: string }[] = [
  { id: "byHand", label: "Checking one rule in one bid by hand", unit: "minutes" },
  { id: "clear", label: "Confirming a clear result from the AI", unit: "minutes" },
  { id: "setup", label: "Setting up a tender in BidVaLens", unit: "hours" },
  { id: "officers", label: "Officers who check every bid", unit: "people" },
  { id: "rate", label: "Cost of one officer's hour", unit: "₹" },
];

/** A tender the AI has read: how many checks there are, and how many came back clear. */
export interface Work {
  id: string;
  name: string;
  bids: number;
  checks: number;
  clear: number;
}

/** Counts what the AI found at the start, so the figure does not move as officers decide. */
export function workOf(id: string, b: Bundle): Work {
  return {
    id,
    name: b.tender.about.short,
    bids: b.bids.length,
    checks: b.bids.length * b.tender.criteria.length,
    clear: easyItems(b, derive([]), (bid, c) => bid.findings[c]).length,
  };
}

export function saving(w: Pick<Work, "checks" | "clear">, a: Assumptions) {
  const before = ((w.checks * a.byHand) / 60) * a.officers;
  // A check that is not clear takes a person as long as it does by hand.
  const after = ((w.clear * a.clear + (w.checks - w.clear) * a.byHand) / 60) * a.officers + a.setup;
  return { before, after, hours: before - after, rupees: (before - after) * a.rate };
}

const KEY = "bidvalens-time";
export const usable = (v: unknown) => typeof v === "number" && v >= 0 && v < 1e7;

/** The assumptions last typed in this browser, so the report and the Time saved page agree. */
export function savedAssumptions(): Assumptions {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    const good = Object.entries(kept).filter(([k, v]) => k in DEFAULTS && usable(v));
    return { ...DEFAULTS, ...Object.fromEntries(good) };
  } catch {
    return DEFAULTS;
  }
}
export function keepAssumptions(a: Assumptions) {
  try {
    localStorage.setItem(KEY, JSON.stringify(a));
  } catch {} // private windows may refuse; the page still works
}
