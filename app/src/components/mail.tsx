"use client";

import { useCallback, useEffect, useEffectEvent, useState } from "react";
import { useStore } from "@/lib/store";
import type { EmailReply, SentEmail } from "@/lib/types";
import { call } from "@/lib/upload";
import { Notice } from "./ui";

/** The buyer's real address, or "" if this copy cannot send. Only the local program with an AgentMail key can. */
export function useMail(): string {
  const [ready, setReady] = useState("");
  useEffect(() => {
    call<{ mail: string }>("GET", "status").then(
      (s) => setReady(s.mail),
      () => {},
    );
  }, []);
  return ready;
}

export const sendMail = (to: string, subject: string, letter: string, ref: string) =>
  call<SentEmail>("POST", "mail", { to, subject, letter, ref });

/** Look for the reply to one bidder's letter, and record it. Returns what to tell the officer. */
export function useLook() {
  const { act } = useStore();
  return useCallback(
    async (bid: string, { thread, to, ref, at }: SentEmail): Promise<string | null> => {
      try {
        const { reply } = await call<{ reply: EmailReply | null }>(
          "GET",
          `mail/${encodeURIComponent(thread)}?${new URLSearchParams({ to, ref, at })}`,
        );
        // The words in an email are not checked evidence, so they never change a finding by themselves.
        return reply
          ? act({ type: "reply_received", bid, updated: [], refused: [], email: reply })
          : "No reply yet. Email can take a minute to arrive.";
      } catch (problem) {
        return (problem as Error).message;
      }
    },
    [act],
  );
}

/** Looks for awaited replies while any screen is open, and announces the ones that arrive. */
export function MailWatch() {
  const { state, nameOf } = useStore();
  const look = useLook();
  const [arrived, setArrived] = useState<string | null>(null);
  const awaited = Object.entries(state.clarifications).filter(([, c]) => c.status === "waiting" && c.email);
  const any = awaited.length > 0;
  const check = useEffectEvent(async () => {
    for (const [bid, c] of awaited) if ((await look(bid, c.email!)) === null) setArrived(bid);
  });
  useEffect(() => {
    if (!any) return;
    const timer = setInterval(() => void check(), 15_000);
    return () => clearInterval(timer);
  }, [any]);
  if (!arrived) return null;
  return (
    <div className="mb-4" role="status">
      <Notice>
        <strong>An email reply has arrived</strong> for {arrived} {nameOf(arrived)}.{" "}
        <a className="font-semibold text-brand underline" href={`/clarifications/?bid=${arrived}`}>
          Read it
        </a>{" "}
        <button className="ml-2 underline" onClick={() => setArrived(null)}>
          Dismiss
        </button>
      </Notice>
    </div>
  );
}

/** The bidder's own words, clearly marked as unchecked. */
export function Answer({ reply }: { reply: EmailReply }) {
  return (
    <div className="space-y-1">
      <p>
        <strong>Email reply from {reply.from}</strong>
      </p>
      <p className="max-h-60 overflow-y-auto whitespace-pre-wrap border-l-2 border-line pl-3">
        {reply.text || "(no text)"}
      </p>
      {reply.files.length > 0 && (
        <p>
          Attached: {reply.files.join(", ")}.{" "}
          <span className="text-muted">Attachments are not opened or read in this version.</span>
        </p>
      )}
      <p className="text-muted">These are the sender&apos;s words, not checked evidence. No finding was changed.</p>
    </div>
  );
}
