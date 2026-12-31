import { rupees } from "./format";
import { breachOpen, checksOf, easyItems, key, resultOf, type State } from "./logic";
import { isLow } from "./qcbs";
import type { Bid, Bundle, CriterionId, Finding, Price, Role } from "./types";

/** Works out where a tender stands and what to do next, only from its state. Nothing here is stored. */
export interface Advice {
  title: string;
  /** What to press, in the words shown on the screen. */
  text: string;
  why: string;
  href: string;
  role: Role;
  /** The part of the screen that "Show me" points to. */
  target?: string;
  done?: boolean;
  /** Checks still open, which the demo can fill in. `main` once the visitor has tried enough. */
  rest?: { count: number; main?: boolean };
}

/** Two checks to try by hand in the large tender: a missing paper, and a judgement. Either answer leads to a full ending. */
const TRY: Record<string, [bid: string, check: CriterionId, plain?: string][]> = {
  T1: [
    ["B01", "C1"],
    [
      "B10",
      "C2",
      "The tender wants past supply of cast steel valves. This bidder supplied the same kind of valve in cast iron, a different metal. Is that similar enough? You decide, and either answer works here. Choose one, pick a reason, then press “Save decision”.",
    ],
  ],
};

const LOW = "Decide on the low price";
const LAST = "Compare and save";

export function stepsOf(b: Bundle): { title: string; href: string }[] {
  const quality = b.tender.award.method === "QCBS";
  return [
    { title: "Confirm the rules", href: "/setup/" },
    { title: "Check the bids", href: "/matrix/" },
    ...(quality ? [{ title: "Give quality marks", href: "/marks/" }] : []),
    { title: "Approve the report", href: "/report/" },
    { title: "Open prices", href: "/report/" },
    ...(quality ? [{ title: LOW, href: "/report/" }] : []),
    { title: LAST, href: "/report/" },
  ];
}

/** Opened bids whose price is unusually low. Empty until the prices have loaded. */
export function lowBids(b: Bundle, s: State, prices: Record<string, Price | null>): string[] {
  const { award, estimated_value } = b.tender;
  if (award.method === "L1" || !s.opened) return [];
  return s.opened.filter((bid) => {
    const price = prices[bid]?.price;
    return !!price && isLow(price, estimated_value, award.low_price.below_estimate_percent);
  });
}

/** The current step. Without prices, as in the list of tenders, a recorded decision shows that step 6 is done. */
export function position(b: Bundle, s: State, low?: string[]): number {
  const titles = stepsOf(b).map((x) => x.title);
  const at = (title: string) => titles.indexOf(title);
  if (!s.confirmed) return 0;
  if (!s.approvedAt) {
    if (b.bids.some((bid) => checksOf(s, bid) === "open" || breachOpen(s, bid, b.tender))) return 1;
    return b.bids.some((bid) => resultOf(s, bid, b.tender) === "open") ? 2 : at("Approve the report");
  }
  if (!s.opened) return at("Open prices");
  const settled = low
    ? low.every((bid) => s.lowPrice[bid]?.decision)
    : Object.values(s.lowPrice).some((p) => p.decision);
  return at(LOW) > 0 && !settled ? at(LOW) : at(LAST);
}

/** Whether each role has something to do or see. The officer works first, so the others would find nothing yet. */
export function hasWork(tenders: { bundle: Bundle; state: State; started: boolean }[]): Record<Role, boolean> {
  return {
    officer: true,
    chair: tenders.some(
      ({ bundle: b, state }) =>
        position(b, state) >= stepsOf(b).findIndex((step) => step.title === "Approve the report"),
    ),
    auditor: tenders.some((t) => t.started),
  };
}

export function advise(
  b: Bundle,
  s: State,
  finding: (bid: Bid, criterion: CriterionId) => Finding,
  prices: Record<string, Price | null>,
): { at: number; now: Advice } {
  const low = lowBids(b, s, prices);
  const at = position(b, s, s.opened?.every((bid) => bid in prices) ? low : undefined);
  const title = stepsOf(b)[at].title;
  if (at === 0) return { at, now: confirm(b) };
  if (at === 1) {
    const now = check(b, s, finding);
    const total = b.bids.length * b.tender.criteria.length;
    const easy = easyItems(b, s, finding).length;
    const left = total - Object.keys(s.decisions).length - (easy > 1 ? easy : 0);
    if (easy > 1) {
      const tries = TRY[b.tender.id]?.length ?? left;
      const more =
        tries < left
          ? ` ${left} checks need a person. You will try ${tries} of them, and the demo can fill in the rest.`
          : left
            ? ` ${left} ${left === 1 ? "check needs" : "checks need"} your own decision.`
            : "";
      return { at, now: { ...now, text: now.text + more } };
    }
    return { at, now: left ? { ...now, rest: { count: left, main: now.rest?.main } } : now };
  }
  if (title === "Give quality marks") return { at, now: marks(b) };
  if (title === "Approve the report") return { at, now: approve(b, s) };
  if (title === "Open prices") return { at, now: open(b, s) };
  if (title === LOW) return { at, now: lowPrice(b, s, low, prices) };
  return { at, now: compare(b) };
}

function confirm(b: Bundle): Advice {
  return {
    title: "Read the rules, then confirm them",
    text: `Look at the ${b.tender.criteria.length} checks and how the winner is chosen. Then press “Confirm all criteria”.`,
    why: "Bids may be judged only on the rules that were published. Confirming them first stops anyone changing the rules to suit a bidder.",
    href: "/setup/",
    role: "officer",
    target: "confirm",
  };
}

function check(b: Bundle, s: State, finding: (bid: Bid, criterion: CriterionId) => Finding): Advice {
  const officer = "officer" as const;
  const name = (id: string) => b.tender.criteria.find((c) => c.id === id)!.name;
  const review = (bid: Bid, id: CriterionId) => `/review/?bid=${bid.bid}&criterion=${id}`;
  const easy = easyItems(b, s, finding);
  if (easy.length > 1)
    return {
      title: `Accept the ${easy.length} clear results together`,
      text: `Press the button that starts “Accept ${easy.length} high-confidence”. Then press OK. Click any cell first if you want to see its evidence.`,
      why: "The AI found no gap in these and was very sure. You accept them in one step, and spend your time where something is missing, wrong or unclear.",
      href: "/matrix/",
      role: officer,
      target: "bulk",
    };

  const waiting = b.bids.find((bid) => s.clarifications[bid.bid]?.status === "waiting");
  const mailed = waiting && s.clarifications[waiting.bid].email;
  if (mailed)
    return {
      title: `Wait for the email reply about ${waiting.bid}, ${waiting.name}`,
      text: `The letter went to ${mailed.to}. Open that mailbox and reply. Your answer appears here, usually within a minute.`,
      why: "The reply is shown to you, and you decide what it changes.",
      href: `/clarifications/?bid=${waiting.bid}`,
      role: officer,
      target: "reply",
    };
  if (waiting) {
    const answers = b.replies.includes(waiting.bid);
    return {
      title: `Get the reply from ${waiting.bid}, ${waiting.name}`,
      text: answers
        ? "Press “Simulate the bidder's reply”."
        : "This bidder will not reply. Press “Skip to the reply deadline”, then decide without the document.",
      why: "A real bidder would have a week to answer. The demo skips the wait.",
      href: `/clarifications/?bid=${waiting.bid}`,
      role: officer,
      target: answers ? "reply" : "skip",
    };
  }

  const open = b.bids.flatMap((bid) =>
    b.tender.criteria.filter((c) => !s.decisions[key(bid.bid, c.id)]).map((c) => ({ bid, id: c.id })),
  );
  const ask = (bid: Bid, id: CriterionId): Advice => ({
    title: `Ask ${bid.bid}, ${bid.name}, about: ${name(id)}`,
    text: `${finding(bid, id).reason}. Read the letter that has been drafted, then press “Send”.`,
    why: "A good bid should not be lost over a paper left out by mistake. The bidder may send a document that already existed, but may not improve the bid.",
    href: `/clarifications/?bid=${bid.bid}`,
    role: officer,
    target: "send",
  });
  const decide = (bid: Bid, id: CriterionId): Advice => {
    const f = finding(bid, id);
    const unsure = f.status === "NEEDS_REVIEW";
    return {
      title: `Decide on ${bid.bid}, ${bid.name}: ${name(id)}`,
      text: unsure
        ? `${f.reason.replace(/\.$/, "")}. Look at the marked place in the document, choose an answer and a reason, then press “Save decision”.`
        : `${f.reason}. Check the marked place in the document, then press “Accept” if you agree, or “Override” if you do not.`,
      why: unsure
        ? "The reading is not certain enough to rely on, so a person has to look."
        : "The computer never rejects or passes a bidder. A person does, and the reason is kept.",
      href: review(bid, id),
      role: officer,
      target: "decide",
    };
  };
  const missing = (bid: Bid, id: CriterionId) => {
    const f = finding(bid, id);
    return f.can_clarify && f.status !== "NEEDS_REVIEW" && !s.clarifications[bid.bid];
  };

  const tries = TRY[b.tender.id];
  if (tries && open.length) {
    const i = tries.findIndex(([bid, id]) => !s.decisions[key(bid, id)]);
    if (i < 0 || s.own >= tries.length) {
      const n = open.length;
      return {
        title: `You have seen how it works. Fill in the other ${n} checks`,
        text: `Press “Fill in the other ${n} for me”. The demo adds sample decisions and keeps yours. You can also open any cell and decide it yourself.`,
        why: `In a real tender, an officer opens and decides each of these ${n} checks. Here you can move on and see how the winner is chosen.`,
        href: "/matrix/",
        role: officer,
        rest: { count: n, main: true },
      };
    }
    const bid = b.bids.find((x) => x.bid === tries[i][0])!;
    const now = missing(bid, tries[i][1]) ? ask(bid, tries[i][1]) : decide(bid, tries[i][1]);
    return { ...now, text: tries[i][2] ?? now.text, title: `Try it, ${i + 1} of ${tries.length}. ${now.title}` };
  }

  const breach = b.bids.find((bid) => breachOpen(s, bid, b.tender));
  if (breach) {
    const c = s.integrity[breach.bid];
    return {
      title: `Security breach in ${breach.bid}, ${breach.name}`,
      text: !c
        ? "This bid hides a message telling the AI to pass it. Read it in the red box, then press “Ask the bidder to explain”."
        : !c.replied
          ? "Press “Simulate the bidder's explanation”."
          : "Read the explanation. Then reject the bid or keep it, give a reason and press “Save security decision”.",
      why: "The AI ignored the message, but trying to trick the evaluation is a matter of honesty. The rules allow rejection only after the bidder has had a chance to answer.",
      href: review(breach, b.tender.criteria[0].id),
      role: officer,
      target: "security",
    };
  }

  const gap = open.find(({ bid, id }) => missing(bid, id));
  if (gap) return ask(gap.bid, gap.id);
  const next = open.find(({ bid, id }) => finding(bid, id).status === "NEEDS_REVIEW") ?? open[0];
  return next ? decide(next.bid, next.id) : approve(b, s);
}

function marks(b: Bundle): Advice {
  const { award } = b.tender;
  const minimum = award.method === "QCBS" ? award.minimum_marks : 0;
  return {
    title: "Give each proposal its quality marks",
    text: `Sample marks are filled in, as if the committee had given them. Change any you like, then press “Confirm marks”. A bid needs ${minimum} out of 100 to go on.`,
    why: "Judging the quality of advice is a job for people, so the AI suggests no marks. Prices are still sealed, so they cannot influence anyone.",
    href: "/marks/",
    role: "officer",
    target: "marks",
  };
}

function approve(b: Bundle, s: State): Advice {
  const passed = b.bids.filter((bid) => resultOf(s, bid, b.tender) === "qualified").length;
  return {
    title: "Approve the technical report",
    text: `${passed} of ${b.bids.length} bids qualify. Check the two lists, then press “Approve technical report”.`,
    why: "This locks every decision before any price is seen. Only the committee chair can do it, so no one person controls the whole result.",
    href: "/report/",
    role: "chair",
    target: "approve",
  };
}

function open(b: Bundle, s: State): Advice {
  const n = b.bids.filter((bid) => resultOf(s, bid, b.tender) === "qualified").length;
  return {
    title: `Open the ${n} price bids`,
    text: `Press “Open ${n} price bids”. The others stay sealed for good.`,
    why: "The price of a bidder who did not qualify is never opened, because it no longer matters and could cause doubt.",
    href: "/report/",
    role: "chair",
    target: "open",
  };
}

function lowPrice(b: Bundle, s: State, low: string[], prices: Record<string, Price | null>): Advice {
  const bid = low.find((x) => !s.lowPrice[x]?.decision);
  const base = { href: "/report/", role: "chair" as const };
  if (!bid)
    return {
      ...base,
      title: "Opening the prices",
      text: "One moment.",
      why: "Prices load only after they are opened.",
    };
  const p = s.lowPrice[bid];
  const name = b.bids.find((x) => x.bid === bid)!.name;
  const below = (100 - (prices[bid]!.price! / b.tender.estimated_value) * 100).toFixed(0);
  if (!p)
    return {
      ...base,
      title: `Ask ${bid}, ${name}, to explain its low price`,
      text: `It asks ${rupees(prices[bid]!.price!)}, which is ${below}% below the estimate. Press “Send the request”.`,
      why: "A very low price may mean the work cannot be done properly. The rules say to ask first and never to reject automatically.",
      target: "low",
    };
  if (!p.replied)
    return {
      ...base,
      title: `Get the explanation from ${bid}, ${name}`,
      text: "Press “Simulate the bidder's explanation”.",
      why: "A real bidder would have a week to answer. The demo skips the wait.",
      target: "low",
    };
  return {
    ...base,
    title: `Accept or reject the price of ${bid}, ${name}`,
    text: "Compare its costs with the estimate, weigh the points on each side, then choose, give a reason and press “Save decision”.",
    why: "There is no correct answer here. Your decision can change who comes first, so the reason is kept for anyone who asks later.",
    target: "low",
  };
}

function compare(b: Bundle): Advice {
  return {
    title: "Finished. See who came first and save the record",
    text:
      b.tender.award.method === "QCBS"
        ? "The comparative statement below shows each sum. Download it, or change the low price decision to see the ranking move."
        : "The comparative statement below shows each sum. Download it. As the evaluation officer, you can also untick “Agrees” to see how the shares move.",
    why: "Years later, an auditor or a losing bidder may ask why this bidder won. The statement, the records and the log answer that.",
    href: "/report/",
    role: "chair",
    target: "statement",
    done: true,
  };
}

/** What each screen is for, with the terms it uses. */
export const ABOUT: Record<string, { what: string; words: [string, string][] }> = {
  "/": {
    what: "The list of tenders. Pick one to start or continue.",
    words: [
      ["Tender", "a public invitation to companies to offer goods or services to a government buyer"],
      ["Bid", "a company's offer, with its supporting documents and a sealed price"],
    ],
  },
  "/setup": {
    what: "The published rules that every bid is judged on.",
    words: [
      ["Criterion", "one rule a bid must meet"],
      ["Corrigendum", "an official change to a published tender"],
      ["Tender fee", "a small charge for taking part"],
      ["Bid validity", "how long the bidder promises to keep its offer open"],
      ["QCBS", "Quality and Cost Based Selection: quality and price both earn marks"],
    ],
  },
  "/intake": {
    what: "Every bid that arrived, with its documents and anything unusual found in them.",
    words: [["Warning", "something for a person to look at. It never changes a result by itself"]],
  },
  "/matrix": {
    what: "One row for each bidder and one column for each rule. Click a cell to see the evidence.",
    words: [
      ["Meets, Does not meet, Missing", "what the reading of the documents suggests"],
      ["Needs review", "the reading is not certain, so a person must look"],
      ["Three dots", "how sure the system is. Three filled dots mean very sure"],
    ],
  },
  "/review": {
    what: "One rule for one bidder: the finding on the left, and the place it came from marked in the document.",
    words: [
      ["Evidence", "the exact words in the bid that support the finding"],
      ["Override", "to decide differently from the suggestion, with a reason"],
    ],
  },
  "/clarifications": {
    what: "Letters to bidders about gaps in their bids, and their replies.",
    words: [
      ["Clarification", "a written question to a bidder about something missing or unclear"],
      ["Material change", "a reply that would improve the bid. It is refused, to be fair to others"],
    ],
  },
  "/marks": {
    what: "The committee's marks for the quality of each proposal.",
    words: [
      ["Quality marks", "points out of 100, shared among the items published in the tender"],
      ["Minimum marks", "a bid below this does not go further, and its price stays sealed"],
    ],
  },
  "/report": {
    what: "The final steps: approve the technical result, open the prices and compare them.",
    words: [
      ["L1", "the bidder with the lowest price"],
      ["H-1", "the bidder with the highest combined score for quality and price"],
      ["Comparative statement", "the official table that shows how the winner was worked out"],
      ["Class-I local supplier", "a bidder with at least half of its product's value made in India"],
      ["Abnormally low price", "a price so low that the bidder may not be able to do the work"],
    ],
  },
  "/records": {
    what: "Everything that was found and decided, by whom and when.",
    words: [
      ["Defensibility record", "one bidder's full story, ready for an auditor or a court"],
      ["Audit log", "a list of every action. Entries can be added, never changed"],
    ],
  },
};
