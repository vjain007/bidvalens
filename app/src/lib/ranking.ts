import type { PreferenceRules } from "./types";

/** Same rules as pipeline/evaluate/ranking.py. Both are tested with data/config/preference-examples.json. */
export interface Offer {
  bid: string;
  price: number;
  category: string;
  activity: string;
  localContent: number;
}

export type Preference = "mse" | "local_content";

export interface PreferenceStep {
  limit: number;
  base: number;
  eligible: string[];
  accepted: Record<string, number>;
}

export interface Award {
  ranking: { rank: number; bid: string; price: number }[];
  l1: Offer;
  tied: string[];
  mse: PreferenceStep | null;
  local: PreferenceStep | null;
  allocation: Record<string, number>;
}

export function allocate(
  offers: Offer[],
  quantity: number,
  rules: PreferenceRules,
  declined: (bid: string, preference: Preference) => boolean = () => false,
): Award | null {
  if (!offers.length) return null;
  const ranked = [...offers].sort((a, b) => a.price - b.price || a.bid.localeCompare(b.bid));
  const l1 = ranked[0];
  const { mse, local_content: lc } = rules;
  const allocation: Record<string, number> = {};
  const given = () => Object.values(allocation).reduce((a, b) => a + b, 0);
  const isMse = (o: Offer) => mse.categories.includes(o.category) && mse.activities.includes(o.activity);
  const isClass1 = (o: Offer) => o.localContent >= lc.class_1_min_percent;
  const within = (o: Offer, margin: number) => o.price * 100 <= l1.price * (100 + margin);
  const up = (n: number, percent: number, parts = 1) => Math.ceil((n * percent) / (100 * parts));

  let mseStep: PreferenceStep | null = null;
  if (!isMse(l1)) {
    const eligible = ranked.slice(1).filter((o) => isMse(o) && within(o, mse.margin_percent));
    let accept = eligible.filter((o) => !declined(o.bid, "mse"));
    if (mse.distribution === "lowest_only") accept = accept.slice(0, 1);
    const accepted: Record<string, number> = {};
    for (const o of accept) {
      const share = Math.min(up(quantity, mse.share_percent, accept.length), quantity - given());
      allocation[o.bid] = accepted[o.bid] = share;
    }
    const limit = (l1.price * (100 + mse.margin_percent)) / 100;
    mseStep = { limit, base: quantity, eligible: eligible.map((o) => o.bid), accepted };
  }

  let localStep: PreferenceStep | null = null;
  if (!isClass1(l1)) {
    const remaining = quantity - given();
    const eligible = ranked.slice(1).filter((o) => isClass1(o) && within(o, lc.margin_percent));
    const first = eligible.find((o) => !declined(o.bid, "local_content"));
    const accepted: Record<string, number> = {};
    if (first) {
      accepted[first.bid] = up(remaining, lc.share_percent);
      allocation[first.bid] = (allocation[first.bid] ?? 0) + accepted[first.bid];
    }
    const limit = (l1.price * (100 + lc.margin_percent)) / 100;
    localStep = { limit, base: remaining, eligible: eligible.map((o) => o.bid), accepted };
  }
  allocation[l1.bid] = (allocation[l1.bid] ?? 0) + quantity - given();
  return {
    ranking: ranked.map((o, i) => ({ rank: i + 1, bid: o.bid, price: o.price })),
    l1,
    tied: ranked.filter((o) => o.price === l1.price).map((o) => o.bid),
    mse: mseStep,
    local: localStep,
    allocation,
  };
}
