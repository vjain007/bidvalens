"use client";

import { useState } from "react";
import { PEOPLE } from "@/lib/access";
import type { Role } from "@/lib/types";

/** A simulated single sign-on. No password is asked for, so nobody can type a real one here. */
export function SignIn({
  wanted,
  started,
  onSignIn,
  onStartOver,
}: {
  wanted: Role | null;
  /** Whether a sample tender already holds some work. */
  started: boolean;
  onSignIn: (id: string) => void;
  onStartOver: () => void;
}) {
  const suggested = wanted ?? (started ? null : "officer");
  const [choosing, setChoosing] = useState(!!wanted);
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
        ) : (
          <>
            <h1 className="mt-4 text-xl font-bold">Choose your work account</h1>
            <p className="mt-1 text-muted">Tejovan Refining staff sign-in</p>
            <ul className="mt-4 space-y-2">
              {PEOPLE.map((p) => (
                <li key={p.id}>
                  <button
                    onClick={() => onSignIn(p.id)}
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
