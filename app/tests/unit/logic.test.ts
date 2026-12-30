import { expect, test } from "vitest";
import { csv } from "@/lib/format";
import { mayOpen } from "@/lib/access";
import { derive, refusal, resultOf, START, withLimit, daysPast } from "@/lib/logic";
import type { Action, Bid, Entry, Finding, Role, Tender } from "@/lib/types";

const log = (...actions: Action[]): Entry[] =>
  actions.map((a, i) => ({ ...a, id: i + 1, at: START, by: "officer" as Role }));
const confirm: Action = { type: "confirm_criteria", c1Limit: 48000000 };
const decide = (extra = {}): Action =>
  ({
    type: "decide",
    bid: "B01",
    criterion: "C1",
    ai: "PASS",
    outcome: "MEETS",
    kind: "accept",
    reason: "ok",
    ...extra,
  }) as Action;
const approve: Action = { type: "approve_report", qualified: ["B01"], notQualified: [] };
const open: Action = { type: "open_prices", bids: ["B01"] };

test("US-02.2 nothing can be decided before the criteria are confirmed", () => {
  expect(refusal(derive([]), "officer", decide())).toMatch(/Confirm/);
  expect(refusal(derive(log(confirm)), "officer", decide())).toBeNull();
});

test("US-07.2 a decision needs a reason", () => {
  expect(refusal(derive(log(confirm)), "officer", decide({ reason: " " }))).toMatch(/reason/);
});

test("US-07.3 an earlier decision stays visible after a change", () => {
  const s = derive(log(confirm, decide(), decide({ outcome: "NOT_MET", kind: "override" })));
  expect(s.decisions["B01/C1"].outcome).toBe("NOT_MET");
  expect(s.earlier["B01/C1"][0].outcome).toBe("MEETS");
});

test("US-07.4 the auditor can change nothing", () => {
  for (const a of [confirm, decide(), approve, open])
    expect(refusal(derive(log(confirm)), "auditor", a)).toMatch(/auditor/);
});

test("US-12.2 and US-12.3 only the chair approves, and approval locks decisions", () => {
  expect(refusal(derive(log(confirm)), "officer", approve)).toMatch(/chair/);
  const s = derive(log(confirm, approve));
  expect(refusal(s, "officer", decide())).toMatch(/locked/);
  expect(refusal(s, "officer", { type: "reopen_criteria" })).toMatch(/locked/);
});

test("US-13.1 prices stay sealed until approval", () => {
  expect(refusal(derive(log(confirm)), "chair", open)).toMatch(/sealed/);
  expect(refusal(derive(log(confirm, approve)), "chair", open)).toBeNull();
});

test("US-11.1 a reply that changes a finding needs a new decision", () => {
  const send: Action = { type: "send_clarification", bid: "B01", items: ["C1"], letter: "", days: 7 };
  const waiting = derive(log(confirm, send));
  expect(refusal(waiting, "officer", decide())).toMatch(/Waiting/);
  const s = derive(log(confirm, send, { type: "reply_received", bid: "B01", updated: ["C1"], refused: [] }));
  expect(s.updated["B01/C1"]).toBe(true);
  expect(refusal(s, "officer", decide())).toBeNull();
});

test("correcting the C1 limit recalculates clear results only", () => {
  const ev = (period: string, value: number) => ({ field: "turnover", period, value }) as Finding["evidence"][number];
  const f = {
    status: "PASS",
    suggested: "PASS",
    reason: "",
    steps: ["Required: at least x"],
    evidence: [ev("2023-24", 50), ev("2024-25", 50), ev("2025-26", 50)],
    can_clarify: false,
  } as unknown as Finding;
  expect(withLimit(f, 51, 48).status).toBe("FAIL");
  expect(withLimit(f, 50, 48).status).toBe("PASS");
  expect(withLimit({ ...f, status: "NEEDS_REVIEW" }, 51, 48).status).toBe("NEEDS_REVIEW");
});

test("CSV export cannot carry a spreadsheet formula", () => {
  expect(csv([["=1+1", 'a "b", c', -5]])).toBe('\uFEFF\'=1+1,"a ""b"", c",-5');
});

test("US-34 a security breach is decided only after the bidder is heard, and a rejection settles the bid", () => {
  const ask: Action = { type: "ask_integrity", bid: "B19", letter: "" };
  const reply: Action = { type: "integrity_reply", bid: "B19" };
  const settle = (accept: boolean): Action => ({ type: "decide_integrity", bid: "B19", accept, reason: "r" });
  const no = (s: ReturnType<typeof derive>, a: Action, role: Role = "officer") => refusal(s, role, a);
  expect(no(derive(log(confirm)), settle(false))).toMatch(/explain first/);
  expect(no(derive(log(confirm, ask)), settle(false))).toMatch(/Wait/);
  const heard = derive(log(confirm, ask, reply));
  expect(no(heard, settle(false))).toBeNull();
  expect(no(heard, settle(false), "chair")).toMatch(/officer/);
  expect(no(derive(log(confirm, ask, reply, approve)), settle(false))).toMatch(/locked/);

  const tender = { integrity: {}, award: { method: "L1" } } as unknown as Tender;
  const bid = { bid: "B19", findings: { C1: {} }, warnings: [{ type: "hidden_instruction" }] } as unknown as Bid;
  const met = decide({ bid: "B19" });
  expect(resultOf(derive(log(confirm, met)), bid, tender)).toBe("open");
  expect(resultOf(derive(log(confirm, met, ask, reply, settle(true))), bid, tender)).toBe("qualified");
  const s = derive(log(confirm, met, ask, reply, settle(true), settle(false)));
  expect(resultOf(s, bid, tender)).toBe("not_qualified");
  expect(s.integrity.B19.earlier).toHaveLength(1);
});

test("US-33 each role opens only its own screens", () => {
  expect(["/clarifications/", "/intake", "/upload/tender/"].map((p) => mayOpen("chair", p))).toEqual([
    false,
    false,
    true,
  ]);
  expect(["/report/", "/review/", "/"].every((p) => mayOpen("chair", p))).toBe(true);
  expect(mayOpen("officer", "/upload/")).toBe(true);
  expect(mayOpen("auditor", "/upload/")).toBe(true);
});

test("skipping to a deadline lands just after it, never before", () => {
  const due = "2026-11-30T10:00:00.000Z";
  for (const now of ["2026-11-23T10:00:00.000Z", "2026-11-25T18:00:00.000Z", due]) {
    const landed = Date.parse(now) + daysPast(now, due) * 86_400_000;
    expect(landed).toBeGreaterThan(Date.parse(due));
    expect(landed - Date.parse(due)).toBeLessThanOrEqual(86_400_000);
  }
});
