"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Answer, sendMail, useLook, useMail } from "@/components/mail";
import { Notice, Page, StatusChip } from "@/components/ui";
import { day } from "@/lib/format";
import { changedBy, draftLetter, key, REPLY_DAYS } from "@/lib/logic";
import { useStore } from "@/lib/store";
import type { Bid, Criterion, CriterionId } from "@/lib/types";

function whyNot(c: Criterion): string {
  switch (c.rule) {
    case "average_threshold":
      return "Nothing is missing. The figures are clear and below the limit.";
    case "experience":
      return "A new order would be new evidence of eligibility.";
    case "positive":
      return "Nothing is missing. The figures are clear.";
    case "amount_and_validity_or_exemption":
      return "The deposit is a basic condition of the bid and cannot be corrected later.";
    case "fee_or_exemption":
      return "The fee had to be paid in full by the bid due date.";
    case "offer_validity":
      return "Making the offer last longer now would change the bid.";
    default:
      return "The rules require rejection if the Integrity Pact is not signed.";
  }
}

export default function ClarificationsPage() {
  return (
    <Suspense>
      <Clarifications />
    </Suspense>
  );
}

function Clarifications() {
  const { bundle, state, finding } = useStore();
  const router = useRouter();
  const wanted = useSearchParams().get("bid");
  if (!state.confirmed)
    return (
      <Notice tone="warn">
        Confirm the evaluation criteria first.{" "}
        <Link className="font-semibold text-brand underline" href="/setup/">
          Go to criteria
        </Link>
      </Notice>
    );
  const withGaps = bundle.bids.filter(
    (b) => state.clarifications[b.bid] || bundle.tender.criteria.some((c) => finding(b, c.id).status !== "PASS"),
  );
  const bid = withGaps.find((b) => b.bid === wanted) ?? withGaps[0];
  const label = (b: Bid) => {
    const c = state.clarifications[b.bid];
    if (!c) return "Not sent";
    if (c.status === "replied") return c.refused.length ? "Reply refused" : "Reply received";
    if (c.status === "no_reply") return "No reply";
    return `${daysLeft(state.now, c.dueAt)} left`;
  };
  return (
    <Page
      title="Clarifications"
      intro="Ask bidders for documents that already existed when bids closed. A reply can never change the price or add new experience."
    >
      <div className="grid gap-4 lg:grid-cols-[20rem_1fr]">
        <nav aria-label="Bidders with gaps" className="card max-h-[70vh] overflow-y-auto">
          <ul>
            {withGaps.map((b) => (
              <li key={b.bid} className="border-b border-line/70 last:border-0">
                <button
                  onClick={() => router.push(`/clarifications/?bid=${b.bid}`)}
                  aria-current={b === bid ? "true" : undefined}
                  className={`flex w-full justify-between gap-2 px-3 py-2 text-left ${b === bid ? "bg-brand-soft font-semibold" : "hover:bg-paper"}`}
                >
                  <span>
                    {b.bid} {b.name}
                  </span>
                  <span className="whitespace-nowrap text-xs text-muted">{label(b)}</span>
                </button>
              </li>
            ))}
          </ul>
        </nav>
        {bid && <OneBid key={bid.bid} bid={bid} />}
      </div>
    </Page>
  );
}

function daysLeft(now: string, due: string) {
  const n = Math.max(0, Math.ceil((Date.parse(due) - Date.parse(now)) / 86_400_000));
  return `${n} ${n === 1 ? "day" : "days"}`;
}

function OneBid({ bid }: { bid: Bid }) {
  const { bundle, state, finding, act, can, fileUrl, loadReply } = useStore();
  const sent = state.clarifications[bid.bid];
  const gaps = bundle.tender.criteria.map((c) => ({ c, f: finding(bid, c.id) })).filter((g) => g.f.status !== "PASS");
  const groups = [
    { title: "Missing", items: gaps.filter((g) => g.f.status === "MISSING") },
    { title: "Present, but does not meet the requirement", items: gaps.filter((g) => g.f.status === "FAIL") },
    { title: "Needs review", items: gaps.filter((g) => g.f.status === "NEEDS_REVIEW") },
  ].filter((g) => g.items.length);
  const allowed = gaps.filter((g) => g.f.can_clarify).map((g) => g.c.id);
  const [picked, setPicked] = useState<CriterionId[]>(allowed);
  const [edited, setEdited] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const canMail = useMail();
  const look = useLook();
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState(false);
  const items = picked.filter((id) => allowed.includes(id));
  const letter =
    edited ??
    draftLetter(
      bundle.tender,
      bid,
      items.map((id) => ({ id, finding: finding(bid, id) })),
      state.now,
    );
  const blocked = can({ type: "send_clarification", bid: bid.bid, items, letter, days: REPLY_DAYS });

  /** Send for real if an address is given. A letter that did not go out is not recorded as sent. */
  async function send() {
    const action = { type: "send_clarification", bid: bid.bid, items, letter, days: REPLY_DAYS } as const;
    if (!to.trim()) return setMessage(act(action));
    setBusy(true);
    setMessage(null);
    try {
      const email = await sendMail(to, `Clarification on tender ${bundle.tender.number}, bid ${bid.bid}`, letter);
      setMessage(act({ ...action, email }));
    } catch (problem) {
      setMessage((problem as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function lookNow(thread: string) {
    setBusy(true);
    setMessage(await look(bid.bid, thread));
    setBusy(false);
  }

  async function reply() {
    const r = await loadReply(bid.bid);
    if (!r) return setMessage("This bidder does not reply. Move the demo clock past the deadline to continue.");
    const updated = r.refused.length ? [] : changedBy(bid.findings, r, sent.items);
    setMessage(act({ type: "reply_received", bid: bid.bid, updated, refused: r.refused.map((x) => x.file) }));
  }

  return (
    <div className="space-y-4">
      <section className="card p-4">
        <h2 className="text-base font-bold">
          {bid.bid} {bid.name}
        </h2>
        {!gaps.length && <p className="mt-2">All gaps are closed.</p>}
        {groups.map((g) => (
          <div key={g.title} className="mt-3">
            <h3 className="font-semibold">{g.title}</h3>
            <ul className="mt-1 space-y-2">
              {g.items.map(({ c, f }) => (
                <li key={c.id} className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    className="mt-1"
                    aria-label={`Ask about ${c.name}`}
                    checked={sent ? sent.items.includes(c.id) : items.includes(c.id)}
                    disabled={!f.can_clarify || !!sent}
                    onChange={(e) => {
                      setPicked(e.target.checked ? [...picked, c.id] : picked.filter((x) => x !== c.id));
                      setEdited(null);
                    }}
                  />
                  <div>
                    <Link
                      className="font-semibold text-brand underline"
                      href={`/review/?bid=${bid.bid}&criterion=${c.id}`}
                    >
                      {c.id} {c.name}
                    </Link>{" "}
                    <StatusChip status={f.status} />
                    <p>{f.reason}</p>
                    {!f.can_clarify && (
                      <p className="text-fails">
                        Cannot be clarified. {whyNot(c)} ({c.clause})
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      {sent ? (
        <section className="card space-y-3 p-4" aria-label="Clarification sent">
          <h2 className="font-bold">Sent on {day(sent.sentAt)}</h2>
          {sent.status === "waiting" && (
            <>
              <p>
                Reply due {day(sent.dueAt)}. <strong>{daysLeft(state.now, sent.dueAt)} left.</strong>
              </p>
              {sent.email && (
                <div className="space-y-2">
                  <p>
                    Emailed to <strong>{sent.email.to}</strong>. Reply from there. This page looks for the reply every
                    15 seconds.
                  </p>
                  <button
                    className="btn-main"
                    disabled={busy || !!can({ type: "reply_received", bid: bid.bid, updated: [], refused: [] })}
                    onClick={() => lookNow(sent.email!.thread)}
                  >
                    {busy ? "Looking…" : "Look for the reply now"}
                  </button>
                </div>
              )}
              <button
                className={sent.email ? "btn" : "btn-main"}
                data-guide="reply"
                disabled={!!can({ type: "reply_received", bid: bid.bid, updated: [], refused: [] })}
                onClick={reply}
              >
                Simulate the bidder&apos;s reply
              </button>
            </>
          )}
          {sent.status === "no_reply" && (
            <Notice tone="warn">
              The deadline passed on {day(sent.dueAt)} without a reply. Nothing has been failed automatically. The
              officer now decides on {sent.items.join(", ")}.
            </Notice>
          )}
          {sent.status === "replied" && sent.refused.length > 0 && (
            <Notice tone="stop">
              <strong>This reply may materially change the bid, so it was not used.</strong> It contains an order that
              was not in the original bid. Accepting new evidence of eligibility after bids closed would be unfair to
              other bidders. The finding is unchanged.
              <span className="mt-1 flex gap-3">
                {sent.refused.map((x) => (
                  <a
                    key={x}
                    className="text-brand underline"
                    href={fileUrl(bid.bid, x)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {x.split("/").pop()}
                  </a>
                ))}
              </span>
            </Notice>
          )}
          {sent.status === "replied" && sent.answer && (
            <>
              <Answer reply={sent.answer} />
              <p>
                Now decide on{" "}
                {sent.items.map((id) => (
                  <Link
                    key={id}
                    className="mr-2 font-semibold text-brand underline"
                    href={`/review/?bid=${bid.bid}&criterion=${id}`}
                  >
                    {id}
                  </Link>
                ))}
              </p>
            </>
          )}
          {sent.status === "replied" && !sent.answer && !sent.refused.length && (
            <Notice>
              Reply received and checked.{" "}
              {sent.items.map((id) => (
                <span key={id}>
                  {id} is now <StatusChip status={finding(bid, id).status} />{" "}
                  <Link className="text-brand underline" href={`/review/?bid=${bid.bid}&criterion=${id}`}>
                    {state.decisions[key(bid.bid, id)] ? "View the decision" : "Decide now"}
                  </Link>{" "}
                </span>
              ))}
            </Notice>
          )}
          <details>
            <summary>Letter sent</summary>
            <p className="mt-2 whitespace-pre-wrap border-l-2 border-line pl-3">{sent.letter}</p>
          </details>
        </section>
      ) : (
        <section className="card space-y-3 p-4" aria-label="Draft letter">
          <h2 className="font-bold">Draft letter</h2>
          {items.length ? (
            <>
              <p className="text-muted">Drafted from a fixed template. Edit it as needed.</p>
              <textarea
                aria-label="Letter"
                className="field w-full font-sans leading-relaxed"
                rows={16}
                value={letter}
                onChange={(e) => setEdited(e.target.value)}
              />
              {canMail && (
                <label className="block max-w-xl">
                  <strong>Email it for real (optional)</strong>
                  <input
                    type="email"
                    className="field mt-1 block w-full"
                    placeholder="Your own address, or a tester's"
                    value={to}
                    disabled={!!blocked || busy}
                    onChange={(e) => setTo(e.target.value)}
                  />
                  <span className="mt-1 block text-xs text-muted">
                    Goes to this address only, marked as a test. Leave it empty to simulate the letter and the reply.
                  </span>
                </label>
              )}
              <button className="btn-main" data-guide="send" disabled={!!blocked || busy} onClick={send}>
                {busy ? "Sending…" : `Send${to.trim() ? " by email" : ""}, with ${REPLY_DAYS} days to reply`}
              </button>
              {blocked && <p className="text-muted">{blocked}</p>}
            </>
          ) : (
            <p className="text-muted">
              {allowed.length
                ? "Tick at least one gap to draft a letter."
                : "None of these gaps can be clarified. The officer decides on the evidence in the bid."}
            </p>
          )}
        </section>
      )}
      {message && (
        <p role="alert" className="text-review">
          {message}
        </p>
      )}
    </div>
  );
}
