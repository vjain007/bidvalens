"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { finishChecks } from "@/lib/demo";
import { ROLE_LABEL } from "@/lib/format";
import { ABOUT, advise, stepsOf } from "@/lib/guide";
import { useStore } from "@/lib/store";
import type { Role } from "@/lib/types";

const bare = (path: string) => (path.length > 1 ? path.replace(/\/$/, "") : path);

/** Bring the control into view and outline it for a moment. */
function pointTo(target: string) {
  const found = document.querySelector<HTMLElement>(`[data-guide="${target}"]`);
  if (!found) return;
  found.scrollIntoView({ block: "center", behavior: "smooth" });
  found.classList.remove("guide-flash");
  requestAnimationFrame(() => found.classList.add("guide-flash"));
}

/** Shown at the top of every screen: the steps, what to do now, and what this screen is. */
export function Guide() {
  const { id, choose, tenders, bundle, state, role, signOut, finding, prices, run, loadReply } = useStore();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const path = bare(usePathname());
  const query = useSearchParams().toString();
  const steps = stepsOf(bundle);
  const { at, now } = advise(bundle, state, finding, prices);
  const [wantPath, wantQuery = ""] = now.href.split("?");
  const here = bare(wantPath) === path && (!wantQuery || wantQuery === query);
  const about = ABOUT[path];
  const other = tenders.find((t) => t.id !== id)!;
  const wrongRole = !now.done && role !== now.role;

  const { rest } = now;
  async function fill() {
    setBusy(true);
    try {
      run(await finishChecks(bundle, state, loadReply));
      router.push(bundle.tender.award.method === "QCBS" ? "/marks/" : "/report/");
    } finally {
      setBusy(false);
    }
  }

  if (["/", "/benefits", "/accuracy", "/about"].includes(path)) return null; // these screens carry their own introduction
  return (
    <GuideFrame
      steps={steps}
      at={at}
      now={now}
      actions={
        <>
          {wrongRole ? (
            <button className="btn-main" onClick={() => signOut(now.role)}>
              Sign in as the {ROLE_LABEL[now.role].toLowerCase()}
            </button>
          ) : rest?.main ? null : here ? (
            now.target && (
              <button className="btn" onClick={() => pointTo(now.target!)}>
                Show me where
              </button>
            )
          ) : (
            <Link className="btn-main" href={now.href}>
              Take me there
            </Link>
          )}
          {rest && !wrongRole && (
            <button className={rest.main ? "btn-main" : "btn"} disabled={busy} onClick={fill}>
              Fill in the other {rest.count} for me (demo only)
            </button>
          )}
          {now.done && (
            <>
              <Link className="btn" href="/records/">
                See the records and log
              </Link>
              <Link className="btn" href="/" onClick={() => choose(other.id)}>
                Try the other tender: {other.bundle.tender.about.short}
              </Link>
              <Link className="btn" href="/accuracy/">
                How accurate was the AI?
              </Link>
              <Link className="btn" href="/benefits/">
                See the time saved
              </Link>
            </>
          )}
        </>
      }
      wrongRole={wrongRole ? [now.role, role] : undefined}
      about={about}
    />
  );
}

/** The guide's look, shared with uploaded tenders. */
export function GuideFrame({
  steps,
  at,
  now,
  actions,
  wrongRole,
  about,
}: {
  steps: { title: string; href: string }[];
  at: number;
  now: { title: string; text: string; why?: string; done?: boolean };
  actions?: React.ReactNode;
  /** The role this step needs, and the role that is signed in. */
  wrongRole?: [Role, Role];
  about?: { what: string; words: readonly (readonly [string, string])[] };
}) {
  const [open, setOpen] = useState(true);
  const [away, setAway] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => setAway(e.intersectionRatio < 0.9), { threshold: [0, 0.9] });
    seen.observe(top.current!);
    return () => seen.disconnect();
  }, []);
  return (
    <>
      <section aria-label="Guide" className="mb-5 rounded-md border border-brand/30 bg-white print:hidden">
        <ol className="flex flex-wrap gap-x-1 gap-y-2 border-b border-line px-4 pb-2 pt-3">
          {steps.map((s, i) => {
            const done = i < at || now.done;
            return (
              <li key={s.title} className="min-w-28 flex-1" aria-current={i === at ? "step" : undefined}>
                <Link
                  href={s.href}
                  className={`block border-t-4 pt-1 text-xs hover:underline ${done ? "border-meets" : i === at ? "border-brand font-bold" : "border-line text-muted"}`}
                >
                  {done ? <span aria-hidden>✓</span> : `${i + 1}.`} {s.title}
                  {done && <span className="sr-only"> (done)</span>}
                </Link>
              </li>
            );
          })}
        </ol>
        <div className="px-4 py-3">
          <div ref={top} className="flex flex-wrap items-start justify-between gap-3">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold text-brand">
                {now.done ? "All steps done" : `Step ${at + 1} of ${steps.length}. What to do now`}
              </p>
              <h2 className="text-base font-bold" data-testid="guide-now">
                {now.title}
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {actions}
              <button className="btn" aria-expanded={open} onClick={() => setOpen(!open)}>
                {open ? "Show less" : "Show more"}
              </button>
            </div>
          </div>
          {open && (
            <div className="mt-1 grid gap-x-8 gap-y-3 lg:grid-cols-2">
              <div className="space-y-1">
                <p>{now.text}</p>
                {wrongRole && (
                  <p className="font-semibold text-review">
                    This step belongs to the {ROLE_LABEL[wrongRole[0]].toLowerCase()}. You are signed in as the{" "}
                    {ROLE_LABEL[wrongRole[1]].toLowerCase()}.
                  </p>
                )}
                {now.why && (
                  <p className="text-muted">
                    <strong>Why:</strong> {now.why}
                  </p>
                )}
              </div>
              {about && (
                <div className="lg:border-l lg:border-line lg:pl-8">
                  <p>
                    <strong>This screen:</strong> {about.what}
                  </p>
                  <details className="mt-1">
                    <summary className="font-semibold text-brand">What do the words mean?</summary>
                    <dl className="mt-1 space-y-0.5">
                      {about.words.map(([word, meaning]) => (
                        <div key={word}>
                          <dt className="inline font-semibold">{word}:</dt> <dd className="inline">{meaning}.</dd>
                        </div>
                      ))}
                    </dl>
                  </details>
                </div>
              )}
            </div>
          )}
        </div>
      </section>
      {away && !now.done && (
        <aside
          aria-label="Next step"
          className="fixed inset-x-0 bottom-0 z-20 border-t-2 border-brand bg-white px-5 py-2 shadow-lg print:hidden"
        >
          <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <p>
              <span className="font-semibold text-brand">What to do now:</span> <strong>{now.title}</strong>
            </p>
            <div className="flex flex-wrap gap-2">{actions}</div>
          </div>
        </aside>
      )}
    </>
  );
}
