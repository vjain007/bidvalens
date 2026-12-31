"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useEffectEvent, useState } from "react";
import { createPortal } from "react-dom";
import { GuideFrame } from "@/components/guide";
import { Menu, MENU_PLACE } from "@/components/menu";
import { Bar, Notice } from "@/components/ui";
import { useOnline, useStayOpen } from "@/lib/online";
import { ROLE_LABEL } from "@/lib/format";
import { useStore } from "@/lib/store";
import type { EmailReply, Role } from "@/lib/types";
import { askReset, call, position, priced, type Position, type Project } from "@/lib/upload";
import { ClarifyStep } from "./clarify";
import { CriteriaStep } from "./criteria";
import { FilesStep } from "./files";
import { PointsStep } from "./points";
import { RecordsStep } from "./records";
import { ReportStep } from "./report";
import { ResultsStep } from "./results";
import { ReviewStep } from "./review";

export type Act = (method: string, path: string, body?: unknown) => Promise<boolean>;
/** Where the screens of this tender are. Bidders are given by number, because their names can hold anything. */
export type Go = (screen: Screen, extra?: Record<string, string | number>) => string;
export interface StepProps {
  project: Project;
  at: Position;
  act: Act;
  /** Record something a person did, under the role that is signed in. */
  decide: (type: string, body?: object) => Promise<boolean>;
  /** Nothing can be changed here now: a step is running, or it is not this person's turn. */
  busy: boolean;
  /** Something is running or being saved. */
  working: boolean;
  role: Role;
  go: Go;
}

const SCREENS = {
  files: { label: "Add files", Step: FilesStep, roles: ["officer", "auditor"] },
  criteria: { label: "Criteria", Step: CriteriaStep, roles: ["officer", "chair", "auditor"] },
  evaluation: { label: "Evaluation", Step: ResultsStep, roles: ["officer", "chair", "auditor"] },
  review: { label: "Evidence", Step: ReviewStep, roles: ["officer", "chair", "auditor"] },
  clarifications: { label: "Clarifications", Step: ClarifyStep, roles: ["officer", "auditor"] },
  marks: { label: "Quality marks", Step: PointsStep, roles: ["officer", "chair", "auditor"] },
  report: { label: "Report and prices", Step: ReportStep, roles: ["officer", "chair", "auditor"] },
  records: { label: "Records and log", Step: RecordsStep, roles: ["officer", "chair", "auditor"] },
};
export type Screen = keyof typeof SCREENS;

const WORKING: Record<string, string> = {
  prepare: "Reading the files",
  criteria: "Listing what the tender asks for",
  findings: "Checking each bid",
};

interface Now {
  step: string;
  screen: Screen;
  role: Role;
  title: string;
  text: string;
  why?: string;
  done?: boolean;
}

/** What to do next, worked out from the tender's position. */
function advise(p: Project, at: Position): Now {
  const officer = { role: "officer" as const };
  const chair = { role: "chair" as const, screen: "report" as const };
  if (p.opened) {
    const { settled, result } = priced(p.log);
    if (result)
      return {
        ...chair,
        step: "Prices",
        title: "This tender is finished",
        text: result.bidder ? `The chair recommended ${result.bidder}.` : "The chair recommended nobody.",
        done: true,
      };
    const left = p.qualified.filter((b) => !settled[b]).length;
    return left
      ? {
          ...chair,
          step: "Prices",
          title: `Agree the price of ${left} ${left === 1 ? "bidder" : "bidders"}`,
          text: "Under “Agree one price for each bidder”, say which price counts, or reject the bid with a reason.",
          why: "Only valid prices can be compared. The lowest number is not always a valid price.",
        }
      : {
          ...chair,
          step: "Prices",
          title: "Record the result",
          text: "The valid prices are in order at the bottom of the page. Check the winner and record it.",
        };
  }
  if (p.technical_done)
    return {
      ...chair,
      step: "Prices",
      title: "Open the price files",
      text: "The technical result is locked. Open the prices of the bidders who qualified. The others stay closed for good.",
      why: "Prices are opened last so that they cannot influence the technical check.",
    };
  if (p.submitted)
    return {
      ...chair,
      step: "Approve",
      title: "Approve the technical report",
      text: "Read who is recommended and why. Approve it, or return it to the officer with a reason.",
      why: "Two people must agree before any price is seen.",
    };
  if (!p.files.some((f) => f.bidder !== null))
    return {
      ...officer,
      step: "Add files",
      screen: "files",
      title: "Add the bids",
      text: "Choose one zip for each bidder, or one zip with a folder for each bidder, under “Bids”.",
    };
  if (p.files.some((f) => f.role === "read" && f.pages === null))
    return {
      ...officer,
      step: "Add files",
      screen: "files",
      title: "Read the files",
      text: "Check the “Use” column first: leave out anything private. Then press “Read files”. This is free.",
    };
  if (!p.criteria.length)
    return {
      ...officer,
      step: "Criteria",
      screen: "files",
      title: "Let the AI list the criteria",
      text: "Press “Suggest the criteria”. The expected cost and the most it can spend are shown beside it.",
    };
  if (!p.confirmed)
    return {
      ...officer,
      step: "Criteria",
      screen: "criteria",
      title: "Agree the criteria",
      text: "Compare the list with the tender. Untick what doesn't matter, correct mistakes, then press “Confirm criteria”.",
      why: "Every bid is checked against this list, so a mistake here affects them all.",
    };
  if (!at.checked)
    return {
      ...officer,
      step: "Evaluate",
      screen: "criteria",
      title: "Check the bids",
      text: "Press “Check bids”. The expected cost and the most it can spend are shown beside it.",
    };
  if (at.undecided.length)
    return {
      ...officer,
      step: "Evaluate",
      screen: "evaluation",
      title: `Decide ${at.undecided.length} results`,
      text: "Open the ones that do not say “Meets”, look at the page and decide. Clear results can be accepted together.",
      why: "The AI only suggests. Its accuracy on your tender has not been measured.",
    };
  if (at.unmarked.length)
    return {
      ...officer,
      step: "Quality marks",
      screen: "marks",
      title: "Give the quality marks",
      text: `${at.unmarked.length} bidders still need marks. You give them; the AI never does.`,
    };
  return {
    ...officer,
    step: "Report",
    screen: "report",
    title: "Send the report to the chair",
    text: "Check who qualifies and the reasons, then send it for approval.",
  };
}

function Tender() {
  const query = useSearchParams();
  const router = useRouter();
  const id = query.get("id") ?? "";
  const { role, signOut } = useStore();
  const online = useOnline();
  useStayOpen(!!online);
  const [project, setProject] = useState<Project | null>(null);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [arrived, setArrived] = useState<string | null>(null);
  const running = !!project?.job && !project.job.finished;

  useEffect(() => {
    call("GET", `projects/${encodeURIComponent(id)}`).then(setProject, (e: Error) => setError(e.message));
  }, [id]);

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      call("GET", `projects/${encodeURIComponent(id)}`).then(setProject, () => {});
    }, 1000);
    return () => clearInterval(timer);
  }, [running, id]);

  const act: Act = useCallback(
    async (method, path, body) => {
      setSending(true);
      setError("");
      try {
        setProject(await call(method, `projects/${encodeURIComponent(id)}/${path}`, body));
        return true;
      } catch (e) {
        setError((e as Error).message);
        return false;
      } finally {
        setSending(false);
      }
    },
    [id],
  );

  const at = project && position(project);
  const awaited =
    role === "officer" && project && at && !project.submitted && !project.technical_done
      ? Object.entries(at.made.letters).filter(([, x]) => x.letter.email && !x.reply)
      : [];
  /** Look for replies to letters that were really emailed. */
  const look = useEffectEvent(async () => {
    for (const [bidder, { letter }] of awaited) {
      const { thread, to, ref, at: sent } = letter.email!;
      const found = await call<{ reply: EmailReply | null }>(
        "GET",
        `mail/${encodeURIComponent(thread)}?${new URLSearchParams({ to, ref, at: sent })}`,
      ).catch(() => null);
      const reply = found?.reply;
      if (
        reply &&
        (await act("POST", "decide", { type: "reply", by: role, bidder, text: reply.text, files: reply.files }))
      )
        setArrived(bidder);
    }
  });
  useEffect(() => {
    if (!awaited.length) return;
    const timer = setInterval(() => void look(), 15_000);
    return () => clearInterval(timer);
  }, [awaited.length]);

  if (!project || !at) return error ? <Notice tone="stop">{error}</Notice> : <p className="text-muted">Loading…</p>;

  const go: Go = (screen, extra = {}) =>
    `/upload/tender/?${new URLSearchParams({ id, screen, ...Object.fromEntries(Object.entries(extra).map(([k, v]) => [k, String(v)])) })}`;
  const now = advise(project, at);
  const wanted = query.get("screen") ?? "";
  const screen: Screen = wanted in SCREENS ? (wanted as Screen) : now.screen;
  const { Step, roles, label } = SCREENS[screen];
  const job = project.job;
  const marks = !!project.scoring?.groups.length;
  const items = (Object.keys(SCREENS) as Screen[])
    .filter((s) => s !== "review" && (s !== "marks" || marks) && SCREENS[s].roles.includes(role))
    .map((s) => ({
      href: go(s),
      label: SCREENS[s].label,
      active: s === screen || (s === "evaluation" && screen === "review"),
    }));
  const place = document.getElementById(MENU_PLACE);
  const steps: [string, Screen][] = [
    ["Add files", "files"],
    ["Criteria", "criteria"],
    ["Evaluate", "evaluation"],
    ...(marks ? ([["Quality marks", "marks"]] as [string, Screen][]) : []),
    ["Report", "report"],
    ["Approve", "report"],
    ["Prices", "report"],
  ];
  const needsCheck = !at.checked && ["evaluation", "review", "clarifications", "marks", "report"].includes(screen);
  const needsList = !project.criteria.length && screen === "criteria";
  const wrongRole = !now.done && role !== now.role;
  const officerBusy = running || sending || role !== "officer" || !!project.submitted || project.technical_done;

  return (
    <>
      {place &&
        createPortal(<Menu items={[{ href: "/upload/", label: "Your tenders", active: false }, ...items]} />, place)}
      <GuideFrame
        steps={steps.map(([title, s]) => ({ title, href: go(s) }))}
        at={steps.findIndex(([title]) => title === now.step)}
        now={
          running
            ? { title: "Wait for this step to finish", text: "It moves on by itself. You can leave this page open." }
            : now
        }
        wrongRole={wrongRole && !running ? [now.role, role] : undefined}
        actions={
          running ? undefined : wrongRole ? (
            <button className="btn-main" onClick={() => signOut(now.role)}>
              Sign in as the {ROLE_LABEL[now.role].toLowerCase()}
            </button>
          ) : (
            screen !== now.screen && (
              <Link className="btn-main" href={go(now.screen)}>
                Take me there
              </Link>
            )
          )
        }
      />
      <div aria-live="polite" className="space-y-3 empty:hidden [&:not(:empty)]:mb-4">
        {running && job && (
          <Notice>
            <p className="mb-2 font-semibold">
              {WORKING[job.step]}…{" "}
              {job.total > 0 && `${job.done} of ${job.total}${job.step === "prepare" ? " pages" : ""}`}
            </p>
            <Bar value={job.done} total={job.total || 1} label="Progress" />
            {job.step === "prepare" && (
              <p className="mt-2">
                {online
                  ? "Scans take longest. If someone else is reading files, yours start after theirs. Keep this page open."
                  : "Scans and large drawings take longest. Keep the computer awake until this ends."}
              </p>
            )}
          </Notice>
        )}
        {error && <Notice tone="stop">{error}</Notice>}
        {job?.finished && job.error && <Notice tone="stop">The last step stopped: {job.error}</Notice>}
        {arrived && (
          <Notice>
            <strong>An email reply has arrived</strong> from {arrived}.{" "}
            <Link
              className="font-semibold text-brand underline"
              href={go("clarifications", { bidder: at.bidders.indexOf(arrived) })}
              onClick={() => setArrived(null)}
            >
              Read it
            </Link>
          </Notice>
        )}
      </div>
      <div className="mb-1 flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-muted">{project.name}</p>
        {role !== "auditor" && (project.criteria.length > 0 || at.checked) && (
          <button
            className="btn px-2 py-0.5 text-sm print:hidden"
            disabled={running || sending}
            onClick={async () => {
              if (askReset(project.name) && (await act("POST", "reset", { by: role }))) router.push(go("files"));
            }}
          >
            Reset this tender
          </button>
        )}
      </div>
      {!roles.includes(role) ? (
        <Notice tone="warn">
          <strong>This screen is not part of your role.</strong>{" "}
          <Link href={go("report")} className="font-semibold text-brand underline">
            Go to the report
          </Link>
        </Notice>
      ) : needsCheck || needsList ? (
        <Notice tone="warn">
          <strong>{label} is not ready yet.</strong>{" "}
          {needsList ? "The AI has to list the criteria first." : "The bids have to be checked first."}{" "}
          <Link href={go(now.screen)} className="font-semibold text-brand underline">
            Go to the next step
          </Link>
        </Notice>
      ) : (
        <Step
          key={`${screen}-${screen === "review" || screen === "clarifications" ? query.toString() : project.log.filter((e) => ["criteria_suggested", "submitted", "returned"].includes(e.type)).length}`}
          project={project}
          at={at}
          act={act}
          decide={(type, body) => act("POST", "decide", { type, by: role, ...body })}
          busy={officerBusy}
          working={running || sending}
          role={role}
          go={go}
        />
      )}
    </>
  );
}

export default function TenderPage() {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <Tender />
    </Suspense>
  );
}
