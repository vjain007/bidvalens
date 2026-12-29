import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { parse } from "yaml";
import { sampleMarks } from "@/lib/demo";
import { ABOUT, advise, position, stepsOf } from "@/lib/guide";
import { derive, refusal, resultOf, startOf } from "@/lib/logic";
import { isLow, rankQuality } from "@/lib/qcbs";
import type { Action, Bid, Bundle, Entry, QualityRules, Role, Tender } from "@/lib/types";

const json = (path: string) => JSON.parse(readFileSync(`../data/${path}`, "utf8"));
const tender = parse(readFileSync("../data/config/T2.yaml", "utf8")) as Tender;
const rules = tender.award as QualityRules;

describe("US-28 combined scores", () => {
  const { bids, examples } = json("config/qcbs-examples.json") as {
    bids: Record<string, [number, number]>;
    examples: { technical_weight: number; price_weight: number; order: string[]; combined: Record<string, number> }[];
  };
  test.each(examples)("US-28.4 the manual's example, quality $technical_weight%", (e) => {
    const got = rankQuality(
      Object.entries(bids).map(([bid, [marks, price]]) => ({ bid, marks, price })),
      e,
    );
    expect(got.map((r) => r.bid)).toEqual(e.order);
    expect(Object.fromEntries(got.map((r) => [r.bid, r.combined]))).toEqual(e.combined);
  });

  test("US-28.3 a tie goes to the higher technical score", () => {
    const got = rankQuality(
      [
        { bid: "A", marks: 80, price: 100 },
        { bid: "B", marks: 100, price: 125 },
      ],
      { technical_weight: 50, price_weight: 50 },
    );
    expect(got[0].combined).toBe(got[1].combined);
    expect(got[0].bid).toBe("B");
    expect(rankQuality([], rules)).toEqual([]);
  });

  test("US-30.1 exactly 30% below is not flagged", () => {
    expect(isLow(70, 100, 30)).toBe(false);
    expect(isLow(69, 100, 30)).toBe(true);
  });
});

const bundle: Bundle = {
  tender,
  bids: json("generated/T2/register.json").map(({ bid, name }: { bid: string; name: string }) => {
    const r = json(`results/T2/baseline/${bid}.json`);
    return { bid, name, findings: r.criteria, warnings: [], documents: r.documents } as unknown as Bid;
  }),
  replies: ["B06"],
  source: "test",
  committee: json("generated/T2/committee-marks.json"),
  threshold: 0.8,
};
const start = startOf(tender);
const log = (...actions: Action[]): Entry[] =>
  actions.map((a, i) => ({ ...a, id: i + 1, at: start, by: "officer" as Role }));
const confirm: Action = { type: "confirm_criteria", c1Limit: 12000000, criterion: "C3" };
const all: Action = {
  type: "bulk_accept",
  items: bundle.bids.flatMap((b) => tender.criteria.map((c) => ({ bid: b.bid, criterion: c.id }))),
};
const marks: Action = { type: "confirm_marks", marks: sampleMarks(bundle, () => true) };
const approve: Action = { type: "approve_report", qualified: [], notQualified: [] };
const open: Action = { type: "open_prices", bids: ["B01", "B02"] };
const prices = { B01: { bid: "B01", price: 25200000 }, B02: { bid: "B02", price: 15500000 } };
const ask: Action = { type: "ask_price", bid: "B02", letter: "" };
const reply: Action = { type: "price_reply", bid: "B02" };
const decide: Action = { type: "decide_price", bid: "B02", accept: false, reason: "ok" };

describe("US-27 quality marks", () => {
  const low = bundle.bids.find((b) => b.bid === "B03")!;
  test("a bid needs its marks, and enough of them, to qualify", () => {
    expect(resultOf(derive(log(confirm, all)), low, tender)).toBe("open");
    expect(resultOf(derive(log(confirm, all, marks)), low, tender)).toBe("not_qualified");
    expect(resultOf(derive(log(confirm, all, marks)), bundle.bids[0], tender)).toBe("qualified");
  });
  test("marks are locked once the report is approved", () => {
    expect(refusal(derive(log(confirm, all, marks, approve)), "officer", marks)).toMatch(/locked/);
  });
});

describe("US-30 low price", () => {
  test("only the chair decides, after an explanation, with a reason", () => {
    const opened = derive(log(confirm, all, marks, approve, open));
    expect(refusal(opened, "chair", decide)).toMatch(/Ask the bidder/);
    const asked = derive(log(confirm, all, marks, approve, open, ask));
    expect(refusal(asked, "chair", decide)).toMatch(/Wait/);
    const ready = derive(log(confirm, all, marks, approve, open, ask, reply));
    expect(refusal(ready, "officer", decide)).toMatch(/chair/);
    expect(refusal(ready, "chair", { ...decide, reason: " " } as Action)).toMatch(/reason/);
    expect(refusal(ready, "chair", decide)).toBeNull();
  });
  test("a changed decision keeps the earlier one", () => {
    const again = { ...decide, accept: true } as Action;
    const p = derive(log(confirm, all, marks, approve, open, ask, reply, decide, again)).lowPrice.B02;
    expect(p.decision!.accept).toBe(true);
    expect(p.earlier[0].accept).toBe(false);
  });
});

describe("US-32 guidance", () => {
  const finding = (b: Bid, c: string) => b.findings[c];
  const at = (...actions: Action[]) => {
    const s = derive(log(...actions), start);
    return advise(bundle, s, finding, s.opened ? prices : {});
  };
  test("US-32.4 it moves on by itself, one step at a time", () => {
    const path = [confirm, all, marks, approve, open];
    expect(path.map((_, i) => at(...path.slice(0, i)).at)).toEqual([0, 1, 2, 3, 4]);
    expect(at(...path).at).toBe(5);
    expect(at(...path).now.title).toMatch(/explain its low price/);
    expect(at(...path, ask).now.title).toMatch(/Get the explanation/);
    expect(at(...path, ask, reply).now.title).toMatch(/Accept or reject/);
    expect(at(...path, ask, reply, decide).now.done).toBe(true);
    expect(position(bundle, derive(log(...path, ask, reply, decide)))).toBe(6);
  });
  test("a bid with a gap is asked about before anyone decides on it", () => {
    const clear = {
      type: "bulk_accept",
      items: (all as { items: { bid: string; criterion: string }[] }).items.filter(
        (i) => bundle.bids.find((b) => b.bid === i.bid)!.findings[i.criterion].status === "PASS",
      ),
    } as Action;
    expect(at(confirm, clear).now.href).toBe("/clarifications/?bid=B06");
    const no = { bid: "B06", criterion: "C1", ai: "MISSING", outcome: "NOT_MET", kind: "accept", reason: "x" } as const;
    expect(at(confirm, clear, { type: "decide", ...no }).now.href).toBe("/review/?bid=B04&criterion=C2");
  });
  test("every step leads to a screen that explains itself", () => {
    for (const s of stepsOf(bundle)) expect(ABOUT[s.href.replace(/\/$/, "")]).toBeTruthy();
  });
});
