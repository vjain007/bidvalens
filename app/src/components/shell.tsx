"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useRef, useState } from "react";
import { Guide } from "@/components/guide";
import { MailWatch } from "@/components/mail";
import { Menu, MENU_PLACE } from "@/components/menu";
import { SignIn } from "@/components/sign-in";
import { Welcome } from "@/components/welcome";
import { mayOpen, SCREENS } from "@/lib/access";
import { Notice } from "@/components/ui";
import { finishReview } from "@/lib/demo";
import { hasWork } from "@/lib/guide";
import { day } from "@/lib/format";
import { useStore, type TenderId } from "@/lib/store";

const ACROSS = ["/benefits", "/accuracy", "/about"];

export function Shell({ children }: { children: React.ReactNode }) {
  const { id, choose, tenders, bundle, state, reset, run, log, loadReply, ...user } = useStore();
  const { person, role } = user;
  const path = usePathname();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const active = (href: string) =>
    (href === "/" ? path === "/" : path.startsWith(href.slice(0, -1))) ||
    (href === "/matrix/" && path.startsWith("/review"));

  const own = path.startsWith("/upload");
  /** These screens cover every tender, so no single tender is open there. */
  const across = ACROSS.some((p) => path.startsWith(p));
  const inTender = !own && !across;
  const nav = own
    ? [
        { href: "/upload/", label: "Your tenders" },
        { href: "/", label: "Sample tenders" },
      ]
    : across
      ? [
          { href: "/", label: "Tenders" },
          { href: "/accuracy/", label: "AI accuracy" },
          { href: "/benefits/", label: "Time saved" },
          { href: "/about/", label: "How this was built" },
        ]
      : SCREENS.filter(
          (s) => s.roles.includes(role) && (s.href !== "/marks/" || bundle.tender.award.method === "QCBS"),
        );

  /** Stay on the same screen where both tenders have it, without the bidder that was open. */
  function change(next: TenderId) {
    if (next === id && inTender) return;
    choose(next);
    if (!inTender) return router.push("/setup/");
    const shared = !["/review", "/marks"].some((p) => path.startsWith(p));
    router.push(shared ? path : "/matrix/");
  }

  if (!user.welcomed) return <Welcome back={!!person} onStart={() => user.setWelcomed(true)} />;
  if (!person)
    return (
      <SignIn
        wanted={user.wanted}
        started={tenders.some((t) => t.started)}
        hasWork={path.startsWith("/upload") ? { officer: true, chair: true, auditor: true } : hasWork(tenders)}
        onSignIn={user.signIn}
        onStartOver={user.startOver}
      />
    );

  async function skip() {
    setBusy(true);
    const steps = await finishReview(bundle, loadReply);
    reset();
    run(steps);
    setBusy(false);
    dialog.current?.close();
    router.push("/report/");
  }

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:bg-white focus:p-2"
      >
        Skip to content
      </a>
      <header className="bg-ink text-white print:hidden">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-5 gap-y-2 px-5 py-2.5">
          <Link href="/" className="text-lg font-bold">
            BidVaLens
          </Link>
          <div
            role="group"
            aria-label="Choose a tender"
            className="flex overflow-hidden rounded border border-white/40"
          >
            {tenders.map((t) => (
              <button
                key={t.id}
                aria-pressed={inTender && t.id === id}
                onClick={() => change(t.id)}
                className={`px-3 py-1 text-left text-sm ${inTender && t.id === id ? "bg-white text-ink" : "hover:bg-white/15"}`}
              >
                <span className="block font-semibold">{t.bundle.tender.about.short}</span>
                <span className="block text-xs">
                  {t.bundle.tender.award.method === "QCBS" ? "Best quality and price" : "Lowest price"}
                </span>
              </button>
            ))}
            {mayOpen(role, "/upload/") && (
              <button
                aria-pressed={own}
                onClick={() => router.push("/upload/")}
                className={`border-l border-white/40 px-3 py-1 text-left text-sm ${own ? "bg-white text-ink" : "hover:bg-white/15"}`}
              >
                <span className="block font-semibold">Your own tender</span>
                <span className="block text-xs">Upload and test</span>
              </button>
            )}
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2 text-sm">
            <button
              onClick={() => user.setWelcomed(false)}
              className="rounded border border-white/40 px-2 py-0.5 hover:bg-white/15"
            >
              How it works
            </button>
            {inTender && (
              <>
                <button
                  onClick={() => dialog.current?.showModal()}
                  className="rounded border border-white/40 px-2 py-0.5 hover:bg-white/15"
                >
                  Demo controls
                </button>
              </>
            )}
            <span className="ml-2 leading-tight" data-testid="person">
              <strong className="block">{person.name}</strong>
              <span className="block text-xs text-white/75">{person.title}</span>
            </span>
            <button
              onClick={() => user.signOut()}
              className="rounded border border-white/40 px-2 py-0.5 hover:bg-white/15"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>
      <nav aria-label="Main" className="border-b border-line bg-white print:hidden">
        {path.startsWith("/upload/tender") ? (
          <div id={MENU_PLACE} className="min-h-11" />
        ) : (
          <Menu items={nav.map((n) => ({ ...n, active: active(n.href) }))} />
        )}
      </nav>
      <main id="main" className="mx-auto w-full max-w-[1400px] flex-1 px-5 py-5">
        <Suspense>{!own && <Guide />}</Suspense>
        {!own && role === "officer" && <MailWatch />}
        {mayOpen(role, path) ? (
          children
        ) : (
          <Notice tone="warn">
            <strong>This screen is not part of your role.</strong> You are signed in as {person.name},{" "}
            {person.title.toLowerCase()}. {person.can}.{" "}
            <Link href="/" className="font-semibold text-brand underline">
              Go to the tenders
            </Link>
          </Notice>
        )}
      </main>
      <footer className="border-t border-line px-5 pb-16 pt-3 text-center text-xs text-muted">
        Concept prototype.{" "}
        {own ? "These are documents you added." : "Every company, person, document and number is invented."} The AI
        reads and suggests; people decide.
      </footer>
      <dialog
        ref={dialog}
        aria-labelledby="demo-title"
        className="m-auto w-[min(30rem,92vw)] rounded-md p-5 text-ink backdrop:bg-ink/50"
      >
        <h2 id="demo-title" className="text-lg font-bold">
          Demo controls
        </h2>
        <p className="mt-2 text-muted">For presenting only. A real product would not have these.</p>
        <p className="mt-3">
          Demo date: <strong data-testid="clock">{day(state.now)}</strong>
          <span className="block text-xs text-muted">
            The sample tenders have their own date, so that a bidder&apos;s week to reply can be skipped in
            Clarifications.
          </span>
        </p>
        <div className="mt-4 space-y-3">
          <div>
            <button
              className="btn"
              onClick={() => {
                dialog.current?.close();
                router.push("/");
                user.startOver();
              }}
            >
              Start over for a new visitor
            </button>
            <p className="mt-1 text-xs text-muted">
              Clears both sample tenders and goes back to the first screen. Opening the demo in a new tab does the same.
            </p>
          </div>
          <div>
            <button className="btn-main" disabled={busy || role !== "officer"} onClick={skip}>
              Complete the technical review
            </button>
            <p className="mt-1 text-xs text-muted">
              {role !== "officer" && "Sign in as the evaluation officer to use this. "}
              Starts this tender over, then fills in every decision, including the gaps a person should judge, so you
              can go straight to approval and prices.
            </p>
          </div>
          <div>
            <button
              className="btn"
              onClick={() => {
                reset();
                dialog.current?.close();
                router.push("/");
              }}
            >
              Reset this tender
            </button>
            <p className="mt-1 text-xs text-muted">
              Clears {log.length} recorded actions and returns the demo date to the start.
            </p>
          </div>
        </div>
        <form method="dialog" className="mt-4 text-right">
          <button className="btn">Close</button>
        </form>
      </dialog>
    </div>
  );
}
