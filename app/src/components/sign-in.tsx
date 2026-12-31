"use client";

import { useState } from "react";
import { PEOPLE, type Person } from "@/lib/access";
import { ROLE_LABEL } from "@/lib/format";
import type { Role } from "@/lib/types";

/** A simulated single sign-on. No password is asked for, so nobody can type a real one here. */
export function SignIn({
  wanted,
  started,
  hasWork,
  onSignIn,
  onStartOver,
}: {
  wanted: Role | null;
  /** Whether a sample tender already holds some work. */
  started: boolean;
  /** Roles that would find something to do in the sample tenders. */
  hasWork: Record<Role, boolean>;
  onSignIn: (id: string) => void;
  onStartOver: () => void;
}) {
  const suggested = wanted ?? (started ? null : "officer");
  const [choosing, setChoosing] = useState(!!wanted);
  /** Someone chosen before there is anything for them to do. */
  const [early, setEarly] = useState<Person | null>(null);
  const tooEarly = (p: Person) => !hasWork[p.role] && p.role !== wanted;
  return (
    <main className="flex min-h-screen items-center justify-center bg-ink p-5">
      <div className="w-full max-w-lg rounded-md bg-white p-7">
        <p className="text-lg font-bold">BidVaLens</p>
        {!choosing ? (
          <>
            <h1 className="mt-4 text-xl font-bold">Sign in</h1>
            <p className="mt-1 text-muted">
              Tender evaluation for Tejovan Refining Corporation Limited. What you can see and do depends on your role.
            </p>
            <button className="btn-main mt-5 w-full justify-center py-2.5" onClick={() => setChoosing(true)}>
              Continue with single sign-on
            </button>
            {started && (
              <button className="btn mt-3 w-full justify-center" onClick={onStartOver}>
                Start the demo from the beginning
              </button>
            )}
            <p className="mt-3 text-xs text-muted">
              Single sign-on means you use your work account, with no separate password for BidVaLens.
            </p>
          </>
        ) : early ? (
          <>
            <h1 className="mt-4 text-xl font-bold">The evaluation officer goes first</h1>
            <p className="mt-2">
              {early.role === "chair"
                ? "The committee chair approves the officer's report and opens the prices. The officer has not checked the bids of a sample tender yet, so the chair has nothing to do."
                : "The auditor reads what the others have done. Nothing has been done in the sample tenders yet."}
            </p>
            <p className="mt-2">
              Start as the evaluation officer. The guide tells you when it is time to change to another role.
            </p>
            <button className="btn-main mt-5 w-full justify-center py-2.5" onClick={() => onSignIn("officer")}>
              Start as the evaluation officer
            </button>
            <button className="btn mt-3 w-full justify-center" onClick={() => onSignIn(early.id)}>
              Look around as the {ROLE_LABEL[early.role].toLowerCase()} anyway
            </button>
          </>
        ) : (
          <>
            <h1 className="mt-4 text-xl font-bold">Choose your work account</h1>
            <p className="mt-1 text-muted">
              The officer checks the bids first. Then the chair approves the report and opens the prices. The auditor
              can read everything.
            </p>
            <ul className="mt-4 space-y-2">
              {PEOPLE.map((p) => (
                <li key={p.id}>
                  <button
                    onClick={() => (tooEarly(p) ? setEarly(p) : onSignIn(p.id))}
                    aria-label={`Sign in as ${p.name}, ${p.title}`}
                    className={`w-full rounded border px-4 py-3 text-left hover:bg-brand-soft ${p.role === suggested ? "border-2 border-brand bg-brand-soft" : "border-line"}`}
                  >
                    <span className="flex flex-wrap justify-between gap-x-3">
                      <strong>{p.name}</strong>
                      <span className="font-semibold text-brand">{p.title}</span>
                    </span>
                    <span className="block text-xs text-muted">{p.email}</span>
                    <span className="mt-1 block">{p.can}.</span>
                    <span className="block text-muted">{p.cannot}.</span>
                    {tooEarly(p) && (
                      <span className="mt-1 block font-semibold text-review">Comes later, after the officer</span>
                    )}
                    {p.role === suggested && (
                      <span className="mt-1 block font-semibold">
                        {wanted ? "Needed for the next step" : "Start here"}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="mt-5 border-t border-line pt-3 text-xs text-muted">
          Demo sign-in with invented people. No password is asked and no identity is checked. In a real product, your
          organisation&apos;s sign-in service would confirm who you are.
        </p>
      </div>
    </main>
  );
}
