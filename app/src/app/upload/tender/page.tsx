"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { Bar, Notice, Page } from "@/components/ui";
import { call, dollars, type Project } from "@/lib/upload";
import { CriteriaStep } from "./criteria";
import { FilesStep } from "./files";
import { PointsStep } from "./points";
import { ResultsStep } from "./results";

export type Act = (method: string, path: string, body?: unknown) => Promise<boolean>;
export interface StepProps {
  project: Project;
  act: Act;
  busy: boolean;
}

const WORKING: Record<string, string> = {
  prepare: "Reading the files on this computer",
  criteria: "Listing what the tender asks for",
  findings: "Checking each bid",
};

function Tender() {
  const id = useSearchParams().get("id") ?? "";
  const [project, setProject] = useState<Project | null>(null);
  const [error, setError] = useState("");
  const [chosen, setChosen] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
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

  if (!project) return error ? <Notice tone="stop">{error}</Notice> : <p className="text-muted">Loading…</p>;
  const checked = Object.keys(project.findings).length > 0;
  const steps = [
    { label: "Files", open: true, Step: FilesStep },
    { label: "Criteria", open: project.criteria.length > 0, Step: CriteriaStep },
    { label: "Results", open: checked, Step: ResultsStep },
    { label: project.scoring?.scheme === "points" ? "Points" : "Finish", open: checked, Step: PointsStep },
  ];
  const reached = checked ? 2 : project.criteria.length ? 1 : 0;
  const at = chosen !== null && steps[chosen].open ? chosen : reached;
  const { Step } = steps[at];
  const job = project.job;

  return (
    <Page
      title={project.name}
      intro={
        <>
          {project.scoring?.number && <>Tender {project.scoring.number}. </>}
          {project.bidders.length} bidders, {project.files.length} files. Spent on AI: {dollars(project.spent)}
        </>
      }
    >
      <nav aria-label="Steps">
        <ol className="flex flex-wrap gap-2">
          {steps.map((s, i) => (
            <li key={s.label}>
              <button
                className={i === at ? "btn-main" : "btn"}
                aria-current={i === at ? "step" : undefined}
                disabled={!s.open}
                onClick={() => setChosen(i)}
              >
                {i + 1}. {s.label}
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <div aria-live="polite" className="space-y-3">
        {running && job && (
          <Notice>
            <p className="mb-2 font-semibold">
              {WORKING[job.step]}… {job.total > 0 && `${job.done} of ${job.total}`}
            </p>
            <Bar value={job.done} total={job.total || 1} label="Progress" />
          </Notice>
        )}
        {error && <Notice tone="stop">{error}</Notice>}
        {job?.finished && job.error && <Notice tone="stop">The last step stopped: {job.error}</Notice>}
      </div>
      <Step
        key={`${at}-${project.log.filter((e) => e.type === "criteria_suggested").length}`}
        project={project}
        act={act}
        busy={running || sending}
      />
    </Page>
  );
}

export default function TenderPage() {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <Tender />
    </Suspense>
  );
}
