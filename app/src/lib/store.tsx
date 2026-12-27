"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { derive, findingOf, refusal, type State } from "./logic";
import type { Action, Bid, Bundle, CriterionId, Entry, Finding, Price, Reply, Role } from "./types";

const DATA = "/data/T1";
const SAVED = "bidvalens:T1:v1";

interface Saved {
  role: Role;
  log: Entry[];
}

const EMPTY: Saved = { role: "officer", log: [] };
const listeners = new Set<() => void>();
let current: Saved | null = null;

function read(): Saved {
  if (current) return current;
  try {
    current = { ...EMPTY, ...JSON.parse(localStorage.getItem(SAVED) ?? "{}") };
  } catch {
    current = EMPTY;
  }
  return current!;
}

function write(next: Saved) {
  current = next;
  try {
    localStorage.setItem(SAVED, JSON.stringify(next));
  } catch {
    // Storage is blocked or full: the demo still works until the tab closes.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  const other = (e: StorageEvent) => {
    if (e.key !== SAVED) return;
    current = null;
    listener();
  };
  listeners.add(listener);
  window.addEventListener("storage", other);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", other);
  };
}

function append(log: Entry[], action: Action, by: Entry["by"]): Entry[] {
  const at = new Date(Date.parse(derive(log).now) + 60_000).toISOString();
  return [...log, { ...action, id: log.length + 1, at, by }];
}

/** Add an action, and close any clarification whose deadline it passed. */
function step(log: Entry[], action: Action, role: Role): Entry[] {
  let next = append(log, action, action.type === "advance_clock" || action.type === "no_reply" ? "system" : role);
  if (action.type === "advance_clock") {
    const s = derive(next);
    for (const [bid, c] of Object.entries(s.clarifications))
      if (c.status === "waiting" && c.dueAt < s.now) next = append(next, { type: "no_reply", bid }, "system");
  }
  return next;
}

const cache = new Map<string, Promise<unknown>>();
function load<T>(path: string): Promise<T> {
  if (!cache.has(path)) {
    const request = fetch(DATA + path).then((r) => {
      if (!r.ok) throw new Error(`${path}: ${r.status}`);
      return r.json();
    });
    request.catch(() => cache.delete(path));
    cache.set(path, request);
  }
  return cache.get(path) as Promise<T>;
}

/** The bidder's reply, or null if this bidder never replies. */
export async function loadReply(bid: string): Promise<Reply | null> {
  const { replies } = await load<Bundle>("/bundle.json");
  return replies.includes(bid) ? load<Reply>(`/replies/${bid}.json`) : null;
}
export const fileUrl = (bid: string, file: string) => `${DATA}/bids/${bid}/${file}`;

interface Store {
  bundle: Bundle;
  state: State;
  log: Entry[];
  role: Role;
  prices: Record<string, Price | null>;
  setRole: (role: Role) => void;
  act: (action: Action) => string | null;
  can: (action: Action) => string | null;
  run: (steps: [Role, Action][]) => void;
  reset: () => void;
  finding: (bid: Bid, criterion: CriterionId) => Finding;
  nameOf: (bid: string) => string;
}

const Context = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const saved = useSyncExternalStore(subscribe, read, () => EMPTY);
  const [bundle, setBundle] = useState<Bundle | null>(null);
  const [failed, setFailed] = useState(false);
  const [replies, setReplies] = useState<Record<string, Reply>>({});
  const [prices, setPrices] = useState<Record<string, Price | null>>({});
  const state = useMemo(() => derive(saved.log), [saved.log]);

  useEffect(() => {
    load<Bundle>("/bundle.json").then(setBundle, () => setFailed(true));
  }, []);

  const replied = Object.keys(state.updated)
    .map((k) => k.split("/")[0])
    .join();
  useEffect(() => {
    for (const bid of new Set(replied.split(",").filter(Boolean)))
      loadReply(bid).then((r) => r && setReplies((old) => ({ ...old, [bid]: r })));
  }, [replied]);

  // Prices are requested only here, only after opening, and only for the bids that were opened.
  const opened = state.opened?.join() ?? "";
  useEffect(() => {
    for (const bid of opened.split(",").filter(Boolean))
      load<Price>(`/prices/${bid}.json`)
        .catch(() => null)
        .then((p) => setPrices((old) => ({ ...old, [bid]: p })));
  }, [opened]);

  const can = useCallback((a: Action) => refusal(state, saved.role, a), [state, saved.role]);
  const act = useCallback((a: Action) => {
    const now = read();
    const no = refusal(derive(now.log), now.role, a);
    if (!no) write({ ...now, log: step(now.log, a, now.role) });
    return no;
  }, []);

  if (failed) return <p className="p-10">The demo data could not be loaded. Reload the page to try again.</p>;
  const ready = bundle && replied.split(",").every((b) => !b || replies[b]);
  if (!ready) return <p className="p-10 text-muted">Loading the tender…</p>;

  const store: Store = {
    bundle,
    state,
    log: saved.log,
    role: saved.role,
    prices,
    setRole: (role) => write({ ...read(), role }),
    act,
    can,
    run: (steps) => write({ ...read(), log: steps.reduce((log, [role, a]) => step(log, a, role), read().log) }),
    reset: () => {
      setPrices({});
      write(EMPTY);
    },
    finding: (bid, criterion) => findingOf(bundle, state, bid, criterion, replies),
    nameOf: (bid) => bundle.bids.find((b) => b.bid === bid)?.name ?? bid,
  };
  return <Context value={store}>{children}</Context>;
}

export function useStore(): Store {
  const store = useContext(Context);
  if (!store) throw new Error("useStore needs StoreProvider");
  return store;
}
