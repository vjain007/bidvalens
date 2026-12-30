"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Answer, sendMail, useMail } from "@/components/mail";
import { Notice, Page, StatusChip } from "@/components/ui";
import type { EmailReply } from "@/lib/types";
import { AS_STATUS, call, draftUploadLetter, readLabel, when } from "@/lib/upload";
import type { StepProps } from "./page";

export function ClarifyStep(props: StepProps) {
  const { at, go } = props;
  const router = useRouter();
  const wanted = Number(useSearchParams().get("bidder") ?? -1);
  const withGaps = at.bidders.filter(
    (b) => at.made.letters[b] || at.cells.some((x) => x.bidder === b && x.f?.status !== "FOUND"),
  );
  const bidder = withGaps.find((b) => at.bidders.indexOf(b) === wanted) ?? withGaps[0];
  const label = (b: string) => {
    const x = at.made.letters[b];
    return !x ? "Not sent" : x.reply ? "Reply received" : "Reply awaited";
  };
  return (
    <Page
      title="Clarifications"
      intro="Ask bidders for documents that already existed when bids closed. A reply can never change the price or add new experience."
    >
      {!bidder && <Notice>No bidder has a gap, so there is nothing to ask.</Notice>}
      <div className="grid gap-4 lg:grid-cols-[20rem_1fr]">
        {bidder && (
          <nav aria-label="Bidders with gaps" className="card max-h-[70vh] overflow-y-auto">
            <ul>
              {withGaps.map((b) => (
                <li key={b} className="border-b border-line/70 last:border-0">
                  <button
                    onClick={() => router.push(go("clarifications", { bidder: at.bidders.indexOf(b) }))}
                    aria-current={b === bidder ? "true" : undefined}
                    className={`flex w-full justify-between gap-2 px-3 py-2 text-left ${b === bidder ? "bg-brand-soft font-semibold" : "hover:bg-paper"}`}
                  >
                    <span>{b}</span>
                    <span className="whitespace-nowrap text-xs text-muted">{label(b)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        )}
        {bidder && <OneBidder key={bidder} bidder={bidder} {...props} />}
      </div>
    </Page>
  );
}

function OneBidder({ bidder, project, at, decide, busy, go }: StepProps & { bidder: string }) {
  const gaps = at.cells.filter((x) => x.bidder === bidder && x.f && x.f.status !== "FOUND");
  const sent = at.made.letters[bidder];
  const [picked, setPicked] = useState<string[]>(gaps.map((g) => g.c.id));
  const [edited, setEdited] = useState<string | null>(null);
  const [to, setTo] = useState("");
  const [answer, setAnswer] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const inbox = useMail();
  const letter = edited ?? draftUploadLetter(project, bidder, picked);
  const number = at.bidders.indexOf(bidder);
  const ref = `U${project.id.slice(0, 4)}-B${String(number + 1).padStart(2, "0")}`;

  /** A letter that did not go out is not recorded as sent. */
  async function send() {
    setSending(true);
    setMessage(null);
    try {
      const subject = `Clarification on tender ${project.scoring?.number || project.name}`;
      const email = to.trim() ? await sendMail(to, subject, letter, ref) : null;
      await decide("letter", { bidder, items: picked, letter, email });
    } catch (problem) {
      setMessage((problem as Error).message);
    } finally {
      setSending(false);
    }
  }
  async function look() {
    const { thread, to, ref, at: from } = sent.letter.email!;
    setSending(true);
    try {
      const { reply } = await call<{ reply: EmailReply | null }>(
        "GET",
        `mail/${encodeURIComponent(thread)}?${new URLSearchParams({ to, ref, at: from })}`,
      );
      if (reply) await decide("reply", { bidder, text: reply.text, files: reply.files });
      setMessage(reply ? null : "No reply yet. Email can take a minute to arrive.");
    } catch (problem) {
      setMessage((problem as Error).message);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-4">
      <section className="card p-4" aria-label="Gaps">
        <h2 className="font-bold">{bidder}</h2>
        <ul className="mt-2 space-y-2">
          {gaps.map(({ c, f }) => (
            <li key={c.id} className="flex items-start gap-3">
              {!sent && (
                <input
                  type="checkbox"
                  className="mt-1"
                  aria-label={`Ask about ${c.title}`}
                  checked={picked.includes(c.id)}
                  disabled={busy}
                  onChange={(e) =>
                    setPicked(
                      gaps.map((g) => g.c.id).filter((x) => (x === c.id ? e.target.checked : picked.includes(x))),
                    )
                  }
                />
              )}
              <div>
                <Link
                  className="font-semibold text-brand underline"
                  href={go("review", { bidder: number, criterion: c.id })}
                >
                  {c.section} {c.title}
                </Link>{" "}
                <StatusChip status={AS_STATUS[f.status]} label={readLabel(f.status, c)} />
                <span className="block text-muted">{f.gap || f.why || "Nothing in the bid deals with this."}</span>
              </div>
            </li>
          ))}
        </ul>
        {!sent && (
          <p className="mt-3 text-xs text-muted">
            BidVaLens does not know which gaps this tender&apos;s rules allow a bidder to correct. Untick those that
            cannot be put right after bids closed, such as a missing deposit.
          </p>
        )}
      </section>
      {sent ? (
        <section className="card space-y-3 p-4" aria-label="Letter and reply">
          <p>
            Asked on {when(sent.letter.at)}
            {sent.letter.email ? `, by email to ${sent.letter.email.to}` : ". Not emailed by BidVaLens"}.
          </p>
          {sent.reply ? (
            <>
              {sent.letter.email ? (
                <Answer
                  reply={{
                    from: sent.letter.email.to,
                    at: sent.reply.at,
                    text: sent.reply.text,
                    files: sent.reply.files,
                  }}
                />
              ) : (
                <p className="whitespace-pre-wrap border-l-2 border-line pl-3">{sent.reply.text || "No reply came."}</p>
              )}
              <p>
                Now decide on{" "}
                {sent.letter.items.map((id) => (
                  <Link
                    key={id}
                    className="mr-2 font-semibold text-brand underline"
                    href={go("review", { bidder: number, criterion: id })}
                  >
                    {project.criteria.find((c) => c.id === id)?.title}
                  </Link>
                ))}
              </p>
            </>
          ) : (
            <>
              {sent.letter.email && (
                <button className="btn" disabled={busy || sending} onClick={look}>
                  Look for the reply now
                </button>
              )}
              <label className="block font-semibold">
                Record the bidder&apos;s reply
                <textarea
                  className="field mt-1 block w-full font-normal"
                  rows={4}
                  disabled={busy}
                  placeholder="Type or paste what the bidder answered, or say that no reply came"
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                />
              </label>
              <button
                className="btn-main"
                disabled={busy || sending || !answer.trim()}
                onClick={() => decide("reply", { bidder, text: answer })}
              >
                Save the reply
              </button>
            </>
          )}
          <details>
            <summary>Letter</summary>
            <p className="mt-2 whitespace-pre-wrap border-l-2 border-line pl-3">{sent.letter.letter}</p>
          </details>
        </section>
      ) : (
        <section className="card space-y-3 p-4" aria-label="Draft letter">
          <h2 className="font-bold">Draft letter</h2>
          <textarea
            aria-label="Letter"
            className="field w-full font-sans leading-relaxed"
            rows={14}
            value={letter}
            disabled={busy}
            onChange={(e) => setEdited(e.target.value)}
          />
          {inbox && (
            <label className="block max-w-xl font-semibold">
              Email address (optional)
              <input
                type="email"
                className="field mt-1 block w-full font-normal"
                placeholder="name@example.com"
                value={to}
                disabled={busy || sending}
                onChange={(e) => setTo(e.target.value)}
              />
              <span className="mt-1 block text-xs font-normal text-muted">
                The letter is really sent, from {inbox}, and replies go there. Use your own or a test address. Leave it
                empty to only record the letter.
              </span>
            </label>
          )}
          <button className="btn-main" disabled={busy || sending || !picked.length || !letter.trim()} onClick={send}>
            {sending ? "Sending…" : to.trim() ? "Send by email" : "Record the letter as sent"}
          </button>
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
