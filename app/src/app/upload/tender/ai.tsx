"use client";

import { useEffect, useState } from "react";
import { useOnline } from "@/lib/online";
import { AI, call, dollars, limitFor, type AiChoice, type Project } from "@/lib/upload";
import { Notice } from "@/components/ui";
import type { Act } from "./page";

/** Which AI reads this tender. Each choice says where the documents' text goes, because that matters most. */
export function ChooseAi({ project, act, busy }: { project: Project; act: Act; busy: boolean }) {
  const [state, setState] = useState<{ id: AiChoice; model: string; missing: string }[]>([]);
  useEffect(() => {
    const look = () => call<typeof state>("GET", "ai").then(setState, () => {});
    void look();
    window.addEventListener("focus", look); // for example after starting Ollama
    return () => window.removeEventListener("focus", look);
  }, []);
  const online = useOnline();
  if (online)
    return state[0]?.missing ? <Notice tone="warn">{state[0].missing}. You can still read the files.</Notice> : null; // one AI, so there is nothing to choose
  return (
    <fieldset className="card p-4">
      <legend className="sr-only">Which AI reads this tender?</legend>
      <h2 className="font-bold" aria-hidden>
        Which AI reads this tender?
      </h2>
      <div className="mt-3 grid gap-3 lg:grid-cols-3">
        {(Object.keys(AI) as AiChoice[]).map((id) => {
          const found = state.find((x) => x.id === id);
          const chosen = project.ai === id;
          return (
            <label
              key={id}
              className={`block rounded border p-3 ${chosen ? "border-brand bg-brand-soft" : "border-line"}`}
            >
              <span className="flex items-center gap-2 font-semibold">
                <input
                  type="radio"
                  name="ai"
                  checked={chosen}
                  disabled={busy || (!!found?.missing && !chosen)}
                  onChange={() => act("POST", "ai", { choice: id })}
                />
                {AI[id].title}
              </span>
              <span className="mt-1 block">{AI[id].where}</span>
              <span className="mt-1 block text-muted">{AI[id].note}</span>
              {found?.missing ? (
                <span className="mt-2 block font-semibold text-review">Not set up. {found.missing}.</span>
              ) : (
                found && <span className="mt-2 block text-xs text-muted">Model: {found.model}</span>
              )}
            </label>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-muted">
        The accuracy score of the sample tenders was measured with OpenAI only. Whichever AI you choose, every quote it
        gives is checked against the page, and people decide.
      </p>
    </fieldset>
  );
}

/** What pressing an AI button sends, where to, and what it can cost. */
export function Sending({ project, what, cost }: { project: Project; what: string; cost: number }) {
  if (project.ai === "local")
    return (
      <>
        {what} is read by {project.cost.model} on this computer. Nothing is sent anywhere, and it is free. It can take
        long: keep the computer awake.
      </>
    );
  return (
    <>
      Sends {what[0].toLowerCase() + what.slice(1)} to {AI[project.ai].to}. Expected cost at most {dollars(cost)}; it
      stops at {dollars(limitFor(cost))}.
    </>
  );
}
