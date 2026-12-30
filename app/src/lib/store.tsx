"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { PEOPLE, type Person } from "./access";
import { derive, findingOf, refusal, startOf, type State } from "./logic";
import type { Action, Bid, Bundle, CriterionId, Entry, Explanation, Finding, Price, Reply, Role } from "./types";

export const TENDERS = ["T1", "T2"] as const;
export type TenderId = (typeof TENDERS)[number];

const CHOSEN = "bidvalens:tender";
const USER = "bidvalens:user";
const WELCOMED = "bidvalens:welcomed";
const saved = (id: TenderId) => `bidvalens:${id}:v1`;

interface Saved {
  log: Entry[];
}

const EMPTY: Saved = { log: [] };
const listeners = new Set<() => void>();
/** Work is kept for one browser tab, so that a new visitor starts from the beginning. */

/** What was last read from the tab's storage, so that unchanged values keep their identity. */
const current = new Map<string, unknown>();

function recall<T>(name: string, start: T, parse: (text: string) => T): T {
  if (!current.has(name)) {
    let value = start;
    try {
      const text = sessionStorage.getItem(name);
      if (text) value = parse(text);
    } catch {
      // Storage is blocked or damaged: begin again.
    }
    current.set(name, value);
  }
  return current.get(name) as T;
}

function keep(name: string, value: unknown) {
  current.set(name, value);
  try {
    sessionStorage.setItem(name, typeof value === "string" ? value : JSON.stringify(value));
  } catch {
    // Storage is blocked or full: the demo still works until the tab closes.
  }
  listeners.forEach((l) => l());
}

const read = (id: TenderId) => recall(saved(id), EMPTY, (text) => ({ ...EMPTY, ...JSON.parse(text) }) as Saved);
const readChosen = () => recall<TenderId>(CHOSEN, "T1", (text) => TENDERS.find((t) => t === text) ?? "T1");

const readWelcomed = () => recall<string>(WELCOMED, "", (text) => text);
const readUser = () => recall<string>(USER, "", (text) => text);
const personOf = (id: string) => PEOPLE.find((p) => p.id === id) ?? null;
/** Someone who is not signed in has the fewest rights. */
const roleNow = (): Role => personOf(readUser())?.role ?? "auditor";

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function append(log: Entry[], action: Action, by: Entry["by"], start: string): Entry[] {
  const at = new Date(Date.parse(derive(log, start).now) + 60_000).toISOString();
  return [...log, { ...action, id: log.length + 1, at, by }];
}

/** Add an action, and close any clarification whose deadline it passed. */
function step(log: Entry[], action: Action, role: Role, start: string): Entry[] {
  const auto = action.type === "advance_clock" || action.type === "no_reply";
  let next = append(log, action, auto ? "system" : role, start);
  if (action.type === "advance_clock") {
    const s = derive(next, start);
    for (const [bid, c] of Object.entries(s.clarifications))
      if (c.status === "waiting" && c.dueAt < s.now) next = append(next, { type: "no_reply", bid }, "system", start);
  }
  return next;
}

const cache = new Map<string, Promise<unknown>>();
function load<T>(path: string): Promise<T> {
  if (!cache.has(path)) {
    const request = fetch(`/data/${path}`).then((r) => {
      if (!r.ok) throw new Error(`${path}: ${r.status}`);
      return r.json();
    });
    request.catch(() => cache.delete(path));
    cache.set(path, request);
  }
  return cache.get(path) as Promise<T>;
}

type Bundles = Record<TenderId, Bundle>;

interface Store {
  id: TenderId;
  choose: (id: TenderId) => void;
  /** Every tender with its own position, for the list and the tender buttons. */
  tenders: { id: TenderId; bundle: Bundle; state: State; started: boolean }[];
  bundle: Bundle;
  state: State;
  log: Entry[];
  /** Who is signed in, or null. */
  person: Person | null;
  role: Role;
  /** The role the next step needs, so that the sign-in screen can point to it. */
  wanted: Role | null;
  signIn: (person: string) => void;
  /** Whether the introduction has been read in this tab. */
  welcomed: boolean;
  setWelcomed: (read: boolean) => void;
  signOut: (wanted?: Role) => void;
  prices: Record<string, Price | null>;
  act: (action: Action) => string | null;
  can: (action: Action) => string | null;
  run: (steps: [Role, Action][]) => void;
  reset: () => void;
  /** Clear both sample tenders and sign out, for the next visitor. */
  startOver: () => void;
  finding: (bid: Bid, criterion: CriterionId) => Finding;
  nameOf: (bid: string) => string;
  /** The bidder's reply, or null if this bidder never replies. */
  loadReply: (bid: string) => Promise<Reply | null>;
  loadExplanation: (bid: string) => Promise<Explanation>;
  fileUrl: (bid: string, file: string) => string;
  dataUrl: (path: string) => string;
}

const Context = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const id = useSyncExternalStore(subscribe, readChosen, () => "T1" as const);
  const [bundles, setBundles] = useState<Bundles | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    Promise.all(TENDERS.map((t) => load<Bundle>(`${t}/bundle.json`))).then(
      ([T1, T2]) => setBundles({ T1, T2 }),
      () => setFailed(true),
    );
  }, []);
  if (failed) return <p className="p-10">The demo data could not be loaded. Reload the page to try again.</p>;
  if (!bundles) return <p className="p-10 text-muted">Loading the tenders…</p>;
  return (
    <OneTender key={id} id={id} bundles={bundles}>
      {children}
    </OneTender>
  );
}

function useSaved(id: TenderId) {
  return useSyncExternalStore(
    subscribe,
    () => read(id),
    () => EMPTY,
  );
}

function OneTender({ id, bundles, children }: { id: TenderId; bundles: Bundles; children: React.ReactNode }) {
  const [first, second] = [useSaved("T1"), useSaved("T2")];
  const states = useMemo(
    () => ({
      T1: derive(first.log, startOf(bundles.T1.tender)),
      T2: derive(second.log, startOf(bundles.T2.tender)),
    }),
    [first.log, second.log, bundles],
  );
  const logs = { T1: first.log, T2: second.log };
  const person = personOf(useSyncExternalStore(subscribe, readUser, () => ""));
  const role = person?.role ?? "auditor";
  const welcomed = !!useSyncExternalStore(subscribe, readWelcomed, () => "");
  const [wanted, setWanted] = useState<Role | null>(null);
  const { log } = id === "T1" ? first : second;
  const bundle = bundles[id];
  const state = states[id];
  const start = startOf(bundle.tender);
  const [replies, setReplies] = useState<Record<string, Reply>>({});
  const [prices, setPrices] = useState<Record<string, Price | null>>({});

  const loadReply = useCallback(
    async (bid: string) => (bundle.replies.includes(bid) ? load<Reply>(`${id}/replies/${bid}.json`) : null),
    [bundle, id],
  );

  const replied = Object.keys(state.updated)
    .map((k) => k.split("/")[0])
    .join();
  useEffect(() => {
    for (const bid of new Set(replied.split(",").filter(Boolean)))
      loadReply(bid).then((r) => r && setReplies((old) => ({ ...old, [bid]: r })));
  }, [replied, loadReply]);

  // Prices are requested only here, only after opening, and only for the bids that were opened.
  const opened = state.opened?.join() ?? "";
  useEffect(() => {
    for (const bid of opened.split(",").filter(Boolean))
      load<Price>(`${id}/prices/${bid}.json`)
        .catch(() => null)
        .then((p) => setPrices((old) => ({ ...old, [bid]: p })));
  }, [opened, id]);

  const can = useCallback((a: Action) => refusal(state, role, a), [state, role]);
  const act = useCallback(
    (a: Action) => {
      const now = read(id);
      const no = refusal(derive(now.log, start), roleNow(), a);
      if (!no) keep(saved(id), { log: step(now.log, a, roleNow(), start) });
      return no;
    },
    [id, start],
  );

  const ready = replied.split(",").every((b) => !b || replies[b]);
  if (!ready) return <p className="p-10 text-muted">Loading the tender…</p>;

  const store: Store = {
    id,
    choose: (next) => keep(CHOSEN, next),
    tenders: TENDERS.map((t) => ({ id: t, bundle: bundles[t], state: states[t], started: logs[t].length > 0 })),
    bundle,
    state,
    log,
    person,
    role,
    wanted,
    welcomed,
    setWelcomed: (read) => keep(WELCOMED, read ? "yes" : ""),
    signIn: (next) => {
      setWanted(null);
      keep(USER, next);
    },
    signOut: (next) => {
      setWanted(next ?? null);
      keep(USER, "");
    },
    prices,
    act,
    can,
    run: (steps) => keep(saved(id), { log: steps.reduce((l, [r, a]) => step(l, a, r, start), read(id).log) }),
    reset: () => {
      setPrices({});
      keep(saved(id), EMPTY);
    },
    startOver: () => {
      setPrices({});
      setWanted(null);
      for (const t of TENDERS) keep(saved(t), EMPTY);
      keep(CHOSEN, "T1");
      keep(WELCOMED, "");
      keep(USER, "");
    },
    finding: (bid, criterion) => findingOf(bundle, state, bid, criterion, replies),
    nameOf: (bid) => bundle.bids.find((b) => b.bid === bid)?.name ?? bid,
    loadReply,
    loadExplanation: (bid) => load<Explanation>(`${id}/explanations/${bid}.json`),
    fileUrl: (bid, file) => `/data/${id}/bids/${bid}/${file}`,
    dataUrl: (path) => `/data/${id}/${path}`,
  };
  return <Context value={store}>{children}</Context>;
}

export function useStore(): Store {
  const store = useContext(Context);
  if (!store) throw new Error("useStore needs StoreProvider");
  return store;
}
