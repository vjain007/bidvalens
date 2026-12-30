/** The benefits estimate. Formulas and expected results are in docs/08-roi-model.md. Every input is an assumption. */
export interface Inputs {
  tenders: number;
  bids: number;
  hours: number;
  reviewers: number;
  rate: number;
  minutes: number;
  setup: number;
  daysBefore: number;
  daysAfter: number;
  coverage: number;
  delay: number;
  price: number;
  minimum: number;
}
export type Field = keyof Inputs;

export const PRESETS: { id: string; name: string; inputs: Inputs }[] = [
  {
    id: "large",
    name: "Large refinery",
    inputs: {
      tenders: 120,
      bids: 30,
      hours: 3,
      reviewers: 3,
      rate: 1200,
      minutes: 35,
      setup: 6,
      daysBefore: 45,
      daysAfter: 18,
      coverage: 60,
      delay: 0,
      price: 40000,
      minimum: 1500000,
    },
  },
  {
    id: "state",
    name: "State department",
    inputs: {
      tenders: 40,
      bids: 12,
      hours: 2,
      reviewers: 2,
      rate: 800,
      minutes: 30,
      setup: 5,
      daysBefore: 35,
      daysAfter: 16,
      coverage: 70,
      delay: 0,
      price: 40000,
      minimum: 1500000,
    },
  },
  {
    id: "careful",
    name: "Conservative",
    inputs: {
      tenders: 60,
      bids: 20,
      hours: 2,
      reviewers: 2,
      rate: 1000,
      minutes: 45,
      setup: 10,
      daysBefore: 40,
      daysAfter: 25,
      coverage: 80,
      delay: 0,
      price: 40000,
      minimum: 1500000,
    },
  },
];

export const FIELDS: { title: string; fields: { id: Field; label: string; help: string; unit?: string }[] }[] = [
  {
    title: "Your tenders",
    fields: [
      { id: "tenders", label: "Tenders per year", help: "How many tenders you evaluate" },
      { id: "bids", label: "Bids per tender", help: "The usual number of bidders" },
      { id: "reviewers", label: "Officers checking each bid", help: "How many people read every bid" },
      { id: "rate", label: "Cost of an officer's hour", help: "Salary and overheads", unit: "₹" },
    ],
  },
  {
    title: "Checking by hand",
    fields: [
      { id: "hours", label: "Hours per bid, per officer", help: "Reading and checking one bid" },
      { id: "daysBefore", label: "Days to the comparative statement", help: "From opening the bids" },
      { id: "coverage", label: "Bids checked in full today", help: "The rest are checked in part", unit: "%" },
    ],
  },
  {
    title: "Checking with BidVaLens",
    fields: [
      { id: "minutes", label: "Minutes per bid, per officer", help: "Reviewing what the AI found" },
      { id: "setup", label: "Setup hours per tender", help: "Agreeing the rules before checking" },
      { id: "daysAfter", label: "Days to the comparative statement", help: "Bidders still need time to reply" },
    ],
  },
  {
    title: "Money",
    fields: [
      { id: "price", label: "Price per tender", help: "A placeholder, not a real offer", unit: "₹" },
      { id: "minimum", label: "Lowest yearly charge", help: "Paid even with few tenders", unit: "₹" },
      {
        id: "delay",
        label: "Cost of one day's delay",
        help: "Starts at zero because it is easy to overstate",
        unit: "₹",
      },
    ],
  },
];

export function estimate(i: Inputs) {
  const manual = i.bids * i.hours * i.reviewers;
  const assisted = i.bids * (i.minutes / 60) * i.reviewers + i.setup;
  const time = (manual - assisted) * i.rate * i.tenders;
  const delay = (i.daysBefore - i.daysAfter) * i.delay * i.tenders;
  const benefit = time + delay;
  const cost = Math.max(i.price * i.tenders, i.minimum);
  return {
    manual,
    assisted,
    time,
    delay,
    benefit,
    cost,
    net: benefit - cost,
    /** Null when there is no cost to compare with. */
    roi: cost > 0 ? (benefit - cost) / cost : null,
    /** Null when the cost is never earned back. */
    payback: benefit > 0 ? (12 * cost) / benefit : null,
    officerDays: ((manual - assisted) * i.tenders) / 8,
  };
}

/** The fewest tenders a year at which the benefit covers the cost, or null if no number is enough. */
export function breakEven(i: Inputs): number | null {
  const each = estimate({ ...i, tenders: 1 }).benefit;
  if (i.minimum <= 0 && each >= i.price) return 1;
  if (each <= 0 || each < i.price) return null;
  return Math.max(1, Math.ceil(i.minimum / each - 1e-9));
}

/** Net benefit when one input moves 30% down or up and the others stay, largest effect first. */
export function sensitivity(i: Inputs) {
  const names = FIELDS.flatMap((g) => g.fields.map((f) => [f.id, `${f.label}`] as const));
  const label: Partial<Record<Field, string>> = {
    hours: "Hours per bid by hand",
    minutes: "Minutes per bid with BidVaLens",
  };
  return names
    .filter(([id]) => !["coverage", "daysBefore", "daysAfter"].includes(id) && i[id] !== 0)
    .map(([id, name]) => {
      const [low, high] = [0.7, 1.3].map((x) => estimate({ ...i, [id]: i[id] * x }).net);
      return { id, name: label[id] ?? name, low, high, range: Math.abs(high - low) };
    })
    .sort((a, b) => b.range - a.range);
}

/** Read what was typed. Gives the fields that are not usable numbers. */
export function parse(typed: Record<Field, string>): { inputs: Inputs; wrong: Field[] } {
  const wrong: Field[] = [];
  const inputs = Object.fromEntries(
    (Object.keys(typed) as Field[]).map((f) => {
      const n = typed[f].trim() === "" ? NaN : Number(typed[f]);
      if (!Number.isFinite(n) || n < 0 || n > 1e9 || (f === "coverage" && n > 100)) wrong.push(f);
      return [f, n];
    }),
  ) as unknown as Inputs;
  return { inputs, wrong };
}
