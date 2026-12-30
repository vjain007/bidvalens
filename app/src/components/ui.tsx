"use client";

import { OUTCOME_LABEL, STATUS_LABEL } from "@/lib/format";
import type { Finding, Outcome, Status } from "@/lib/types";

const TONE: Record<Status, string> = {
  PASS: "bg-meets-soft text-meets",
  FAIL: "bg-fails-soft text-fails",
  MISSING: "bg-missing-soft text-missing",
  NEEDS_REVIEW: "bg-review-soft text-review",
};
const MARK: Record<Status, string> = { PASS: "✓", FAIL: "✕", MISSING: "–", NEEDS_REVIEW: "?" };

export function StatusChip({ status, label }: { status: Status; label?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 text-xs font-semibold ${TONE[status]}`}
    >
      <span aria-hidden>{MARK[status]}</span>
      {label ?? STATUS_LABEL[status]}
    </span>
  );
}

export function OutcomeChip({ outcome }: { outcome: Outcome }) {
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 text-xs font-semibold text-white ${outcome === "MEETS" ? "bg-meets" : "bg-fails"}`}
    >
      <span aria-hidden>{outcome === "MEETS" ? "✓" : "✕"}</span>
      {OUTCOME_LABEL[outcome]}
    </span>
  );
}

export function Confidence({ finding }: { finding: Finding }) {
  const filled = { high: 3, medium: 2, low: 1 }[finding.confidence];
  return (
    <span className="inline-flex items-center gap-0.5" title={`Confidence: ${finding.confidence}`}>
      <span className="sr-only">Confidence: {finding.confidence}</span>
      {[1, 2, 3].map((n) => (
        <span key={n} aria-hidden className={`h-1.5 w-1.5 rounded-full ${n <= filled ? "bg-muted" : "bg-line"}`} />
      ))}
    </span>
  );
}

export function Page({
  title,
  intro,
  actions,
  children,
}: {
  title: string;
  intro?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-3xl">
          <h1 className="text-xl font-bold">{title}</h1>
          {intro && <p className="mt-1 text-muted">{intro}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2 print:hidden">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warn" | "stop"; children: React.ReactNode }) {
  const look = {
    info: "border-brand/30 bg-brand-soft",
    warn: "border-review/40 bg-review-soft",
    stop: "border-fails/40 bg-fails-soft",
  }[tone];
  return <div className={`rounded-md border px-4 py-3 ${look}`}>{children}</div>;
}

export function Bar({ value, total, label = "Findings decided" }: { value: number; total: number; label?: string }) {
  return (
    <div
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-label={label}
      className="h-2 w-full overflow-hidden rounded-full bg-line"
    >
      <div className="h-full bg-brand" style={{ width: `${(100 * value) / total}%` }} />
    </div>
  );
}
