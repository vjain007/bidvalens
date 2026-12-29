"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useRef, useState } from "react";
import { Guide } from "@/components/guide";
import { finishReview } from "@/lib/demo";
import { day, ROLE_LABEL } from "@/lib/format";
import { useStore, type TenderId } from "@/lib/store";
import type { Role } from "@/lib/types";

const NAV = [
  ["/", "Tenders"],
  ["/setup/", "Criteria"],
  ["/intake/", "Bids received"],
  ["/matrix/", "Evaluation"],
  ["/clarifications/", "Clarifications"],
  ["/marks/", "Quality marks"],
  ["/report/", "Report and prices"],
  ["/records/", "Records and log"],
] as const;

/** For documents the user brings: no demo clock, no roles, and no claim that the data is invented. */
function UploadShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="bg-ink text-white print:hidden">
        <div className="mx-auto flex max-w-[1400px] items-center gap-5 px-5 py-2.5">
          <Link href="/upload/" className="text-lg font-bold">
            BidVaLens
          </Link>
          <span className="text-sm text-white/75">Your own tenders, kept on this computer</span>
          <Link href="/" className="ml-auto text-sm underline">
            Sample tenders
          </Link>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-[1400px] flex-1 px-5 py-5">
        {children}
      </main>
      <footer className="border-t border-line px-5 py-3 text-center text-xs text-muted">
        Concept prototype. These are documents you added, not sample data. The AI reads and suggests; people decide.
      </footer>
    </div>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  const { id, choose, tenders, bundle, state, role, setRole, act, reset, run, log, loadReply } = useStore();
  const path = usePathname();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const active = (href: string) =>
    (href === "/" ? path === "/" : path.startsWith(href.slice(0, -1))) ||
    (href === "/matrix/" && path.startsWith("/review"));

  const nav = NAV.filter(([href]) => href !== "/marks/" || bundle.tender.award.method === "QCBS");

  /** Stay on the same screen where both tenders have it, without the bidder that was open. */
  function change(next: TenderId) {
    if (next === id) return;
    choose(next);
    const shared = !["/review", "/marks"].some((p) => path.startsWith(p));
    router.push(shared ? path : "/matrix/");
  }

  if (path.startsWith("/upload")) return <UploadShell>{children}</UploadShell>;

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
                aria-pressed={t.id === id}
                onClick={() => change(t.id)}
                className={`px-3 py-1 text-left text-sm ${t.id === id ? "bg-white text-ink" : "hover:bg-white/15"}`}
              >
                <span className="block font-semibold">{t.bundle.tender.about.short}</span>
                <span className="block text-xs">
                  {t.bundle.tender.award.method === "QCBS" ? "Best quality and price" : "Lowest price"}
                </span>
              </button>
            ))}
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2 text-sm" data-guide="clock">
            <span title="The demo runs on its own clock">
              Demo date: <strong data-testid="clock">{day(state.now)}</strong>
            </span>
            {[1, 7].map((n) => (
              <button
                key={n}
                onClick={() => act({ type: "advance_clock", days: n })}
                className="rounded border border-white/40 px-2 py-0.5 hover:bg-white/15"
              >
                +{n} {n === 1 ? "day" : "days"}
              </button>
            ))}
            <label className="ml-2 flex items-center gap-1.5">
              Role
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as Role)}
                className="rounded bg-white px-2 py-1 text-ink"
              >
                {(["officer", "chair", "auditor"] as const).map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABEL[r]}
                  </option>
                ))}
              </select>
            </label>
            <button
              onClick={() => dialog.current?.showModal()}
              className="rounded border border-white/40 px-2 py-0.5 hover:bg-white/15"
            >
              Demo controls
            </button>
          </div>
        </div>
      </header>
      <nav aria-label="Main" className="border-b border-line bg-white print:hidden">
        <ul className="mx-auto flex max-w-[1400px] gap-1 overflow-x-auto px-4">
          {nav.map(([href, label]) => (
            <li key={href}>
              <Link
                href={href}
                aria-current={active(href) ? "page" : undefined}
                className={`block whitespace-nowrap border-b-2 px-3 py-2.5 font-semibold ${active(href) ? "border-brand text-brand" : "border-transparent text-muted hover:text-ink"}`}
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <main id="main" className="mx-auto w-full max-w-[1400px] flex-1 px-5 py-5">
        <Suspense>
          <Guide onFinishForMe={skip} busy={busy} />
        </Suspense>
        {children}
      </main>
      <footer className="border-t border-line px-5 py-3 text-center text-xs text-muted">
        Concept prototype. Every company, person, document and number is invented. The AI reads and suggests; people
        decide.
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
        <div className="mt-4 space-y-3">
          <div>
            <button className="btn-main" disabled={busy} onClick={skip}>
              Complete the technical review
            </button>
            <p className="mt-1 text-xs text-muted">
              Starts this tender over, then fills in a careful officer&apos;s decisions, so you can go straight to
              approval and prices.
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
              Clears {log.length} recorded actions and returns the clock to the start.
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
