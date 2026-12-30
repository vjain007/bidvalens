"use client";

import { useEffect, useRef, useState } from "react";

/** Colours checked for colour-blind readers: by hand is always orange, with BidVaLens always blue. */
export const HAND = "#eb6834";
export const APP = "#2a78d6";
/** For "30% lower" and "30% higher", which are neither. */
export const LOWER = "#6a4ce2";
export const HIGHER = "#008a6e";

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const seen = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    seen.observe(ref.current!);
    return () => seen.disconnect();
  }, []);
  return [ref, width] as const;
}

export function Figure({
  title,
  note,
  legend,
  table,
  children,
}: {
  title: string;
  note?: string;
  legend?: [string, string][];
  table: { head: string[]; rows: (string | number)[][] };
  children: React.ReactNode;
}) {
  return (
    <figure className="card p-4" aria-label={title}>
      <figcaption>
        <h3 className="font-bold">{title}</h3>
        {note && <p className="text-muted">{note}</p>}
      </figcaption>
      {legend && (
        <ul className="mt-2 flex flex-wrap gap-4 text-xs text-muted">
          {legend.map(([name, color]) => (
            <li key={name} className="flex items-center gap-1.5">
              <span aria-hidden className="h-2.5 w-2.5 rounded-sm" style={{ background: color }} />
              {name}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3">{children}</div>
      <details className="mt-3 text-xs">
        <summary className="text-brand">Show as a table</summary>
        <table className="grid-table mt-1">
          <thead>
            <tr>
              {table.head.map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((r) => (
              <tr key={r[0]}>
                {r.map((c, i) => (
                  <td key={i}>{c}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

function Tip({ children }: { children: React.ReactNode }) {
  return (
    <span
      role="tooltip"
      className="pointer-events-none absolute left-1/2 top-full z-10 hidden -translate-x-1/2 whitespace-nowrap rounded bg-ink px-2 py-1 text-xs text-white group-hover:block group-focus:block"
    >
      {children}
    </span>
  );
}

/** Horizontal bars from zero, each with its value at the end. */
export function Bars({
  rows,
  max,
}: {
  rows: { label: string; value: number; text: string; tip: string; color: string }[];
  max: number;
}) {
  return (
    <div className="space-y-2">
      {rows.map((r) => (
        <div key={r.label} tabIndex={0} className="group relative grid grid-cols-[8.5rem_1fr] items-center gap-3">
          <span>{r.label}</span>
          <span className="flex items-center gap-2 border-l border-line">
            <span
              className="h-5 rounded-r group-hover:opacity-80"
              style={{ width: `${max ? (78 * Math.max(0, r.value)) / max : 0}%`, background: r.color }}
            />
            <span className="whitespace-nowrap font-semibold">{r.text}</span>
          </span>
          <Tip>{r.tip}</Tip>
        </div>
      ))}
    </div>
  );
}

/** Each row shows how far one input moves the result either side of today's estimate. */
export function Swings({
  rows,
  centre,
  format,
}: {
  rows: { id: string; name: string; low: number; high: number }[];
  centre: number;
  format: (n: number) => string;
}) {
  const reach = Math.max(1, ...rows.flatMap((r) => [Math.abs(r.low - centre), Math.abs(r.high - centre)]));
  const bar = (value: number, color: string) => {
    const size = (50 * Math.abs(value - centre)) / reach;
    const left = value < centre;
    return (
      <span
        className={`absolute inset-y-0 my-auto h-4 group-hover:opacity-80 ${left ? "rounded-l" : "rounded-r"}`}
        style={{
          width: `calc(${size}% - 1px)`,
          background: color,
          ...(left ? { right: "calc(50% + 1px)" } : { left: "calc(50% + 1px)" }),
        }}
      />
    );
  };
  return (
    <div>
      {rows.map((r) => (
        <div
          key={r.id}
          tabIndex={0}
          className="group relative grid grid-cols-[13rem_1fr] items-center gap-3 py-0.5"
          aria-label={`${r.name}: 30% lower gives ${format(r.low)}, 30% higher gives ${format(r.high)}`}
        >
          <span>{r.name}</span>
          <span className="relative h-6">
            <span className="absolute inset-y-0 left-1/2 border-l border-muted/60" />
            {bar(r.low, LOWER)}
            {bar(r.high, HIGHER)}
          </span>
          <Tip>
            30% lower: {format(r.low)}. 30% higher: {format(r.high)}
          </Tip>
        </div>
      ))}
      <div className="grid grid-cols-[13rem_1fr] gap-3 text-xs text-muted">
        <span />
        <span className="text-center">Your estimate now: {format(centre)}</span>
      </div>
    </div>
  );
}

const nice = (n: number) => {
  const p = 10 ** Math.floor(Math.log10(n));
  return ([1, 2, 5, 10].find((k) => k * p >= n) ?? 10) * p;
};

/** One line over a whole-number axis, with the zero line and today's position marked. */
export function Line({
  value,
  at,
  max,
  format,
  xName,
}: {
  value: (x: number) => number;
  at: number;
  max: number;
  format: (n: number) => string;
  xName: string;
}) {
  const [ref, width] = useWidth();
  const [near, setNear] = useState<number | null>(null);
  const height = 230;
  const pad = { left: 84, right: 16, top: 14, bottom: 38 };
  const xs = Array.from({ length: 61 }, (_, i) => (max * i) / 60);
  const ys = xs.map(value);
  const step = nice(Math.max(1, Math.max(0, ...ys) - Math.min(0, ...ys)) / 4);
  const [low, high] = [Math.floor(Math.min(0, ...ys) / step), Math.ceil(Math.max(0, ...ys) / step)];
  const ticks = Array.from({ length: high - low + 1 }, (_, i) => (low + i) * step);
  const x = (n: number) => pad.left + ((width - pad.left - pad.right) * n) / max;
  const y = (n: number) =>
    pad.top + ((height - pad.top - pad.bottom) * (high * step - n)) / Math.max(1, (high - low) * step);
  const xStep = Math.max(1, nice(max / 5));
  const shown = near ?? at;
  const label = `${shown} tenders: ${format(value(shown))}`;
  const leftSide = x(shown) > width / 2;
  return (
    <div ref={ref}>
      {width > 0 && (
        <svg
          width={width}
          height={height}
          tabIndex={0}
          role="img"
          aria-label={`At ${at} tenders a year the net benefit is ${format(value(at))}. Use the arrow keys for other values.`}
          onPointerMove={(e) => {
            const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
            setNear(Math.min(max, Math.max(0, Math.round(((px - pad.left) / (width - pad.left - pad.right)) * max))));
          }}
          onPointerLeave={() => setNear(null)}
          onBlur={() => setNear(null)}
          onKeyDown={(e) => {
            const move = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
            if (move) setNear(Math.min(max, Math.max(0, shown + move * Math.max(1, Math.round(max / 60)))));
          }}
          className="text-xs"
        >
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y(t)}
                y2={y(t)}
                stroke={t === 0 ? "var(--color-muted)" : "var(--color-line)"}
              />
              <text x={pad.left - 8} y={y(t) + 4} textAnchor="end" fill="var(--color-muted)">
                {t === 0 ? "₹0" : format(t)}
              </text>
            </g>
          ))}
          {Array.from({ length: Math.floor(max / xStep) + 1 }, (_, i) => i * xStep).map((t) => (
            <text key={t} x={x(t)} y={height - 20} textAnchor="middle" fill="var(--color-muted)">
              {t}
            </text>
          ))}
          <text x={(pad.left + width) / 2} y={height - 3} textAnchor="middle" fill="var(--color-muted)">
            {xName}
          </text>
          <polyline
            points={xs.map((n, i) => `${x(n)},${y(ys[i])}`).join(" ")}
            fill="none"
            stroke={APP}
            strokeWidth={2}
            strokeLinejoin="round"
          />
          {near !== null && (
            <line x1={x(near)} x2={x(near)} y1={pad.top} y2={height - pad.bottom} stroke="var(--color-muted)" />
          )}
          <circle cx={x(shown)} cy={y(value(shown))} r={5} fill={APP} stroke="white" strokeWidth={2} />
          <text
            x={x(shown) + (leftSide ? -10 : 10)}
            y={Math.max(pad.top + 10, y(value(shown)) - 10)}
            textAnchor={leftSide ? "end" : "start"}
            fontWeight={600}
            fill="var(--color-ink)"
            stroke="white"
            strokeWidth={4}
            paintOrder="stroke"
          >
            {label}
          </text>
        </svg>
      )}
    </div>
  );
}
