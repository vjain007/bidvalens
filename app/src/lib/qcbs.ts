import type { QualityRules } from "./types";

/** Same rules as pipeline/evaluate/qcbs.py. Both are tested with data/config/qcbs-examples.json. */
export interface QualityOffer {
  bid: string;
  marks: number;
  price: number;
}

export interface Score extends QualityOffer {
  technical: number;
  cost: number;
  combined: number;
}

/** Two decimals, halves up, so TypeScript and Python agree. */
const points = (value: number) => Math.floor(value * 100 + 0.5 + 1e-7) / 100;

export function rankQuality(
  offers: QualityOffer[],
  rules: Pick<QualityRules, "technical_weight" | "price_weight">,
): Score[] {
  const best = Math.max(...offers.map((o) => o.marks));
  const lowest = Math.min(...offers.map((o) => o.price));
  return offers
    .map((o) => {
      const technical = (o.marks / best) * 100;
      const cost = (lowest / o.price) * 100;
      const combined = (technical * rules.technical_weight + cost * rules.price_weight) / 100;
      return { ...o, technical: points(technical), cost: points(cost), combined: points(combined) };
    })
    .sort((a, b) => b.combined - a.combined || b.technical - a.technical || a.bid.localeCompare(b.bid));
}

/** More than the given percentage below the estimate. Exactly that much below is not flagged. */
export const isLow = (price: number, estimate: number, belowPercent: number) =>
  price * 100 < estimate * (100 - belowPercent);
