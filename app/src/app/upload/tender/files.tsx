"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Notice, Page } from "@/components/ui";
import { tooBig, useOnline } from "@/lib/online";
import { AI, limitFor, type FileRole, type UploadFile } from "@/lib/upload";
import { ChooseAi, Sending } from "./ai";
import type { StepProps } from "./page";

const size = (n: number) => (n < 1e6 ? `${Math.max(1, Math.round(n / 1e3))} KB` : `${(n / 1e6).toFixed(1)} MB`);

export function FilesStep({ project, act, busy, go }: StepProps) {
  const router = useRouter();
  const online = useOnline();
  const [bidder, setBidder] = useState("");
  const [sending, setSending] = useState("");
  const [large, setLarge] = useState("");
  const tender = project.files.filter((f) => f.bidder === null);
  const waiting = project.files.filter((f) => f.role === "read" && f.pages === null).length;
  const readable = project.files.some((f) => f.role === "read" && f.pages);
  const limit = limitFor(project.cost.criteria);

  async function send(chosen: FileList | null, query: string) {
    setLarge("");
    for (const file of Array.from(chosen ?? [])) {
      const problem = tooBig(online, file);
      if (problem) {
        setLarge(problem);
        break;
      }
      setSending(file.name);
      if (!(await act("PUT", `files?name=${encodeURIComponent(file.name)}&${query}`, file))) break;
    }
    setSending("");
  }

  const groups: [string, UploadFile[]][] = [
    ...(tender.length ? [["Tender", tender] as [string, UploadFile[]]] : []),
    ...project.bidders.map((b): [string, UploadFile[]] => [b, project.files.filter((f) => f.bidder === b)]),
  ];

  return (
    <Page
      title="Add files"
      intro="The tender and the bids it received. Price files stay closed, and private files are left out."
    >
      <div className="grid gap-4 md:grid-cols-2">
        <section className="card p-4">
          <h2 className="font-bold">Tender documents</h2>
          <p className="mb-3 mt-1 text-muted">
            The rules bidders had to follow. If you don&apos;t have them, skip this: BidVaLens can recover the form from
            two or more bids that filled it in.
          </p>
          <input
            type="file"
            multiple
            accept=".pdf,.docx,.xlsx,.zip"
            aria-label="Add tender documents"
            disabled={busy || !!sending}
            onChange={(e) => {
              void send(e.target.files, "part=tender");
              e.target.value = "";
            }}
          />
        </section>
        <section className="card p-4">
          <h2 className="font-bold">Bids</h2>
          <p className="mb-3 mt-1 text-muted">
            Add one zip for each bidder, or one zip with a folder for each. For single files, type the bidder&apos;s
            name first.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2">
              Bidder
              <input
                className="field"
                value={bidder}
                placeholder="Not needed for a zip"
                onChange={(e) => setBidder(e.target.value)}
              />
            </label>
            <input
              type="file"
              multiple
              accept=".pdf,.docx,.xlsx,.zip"
              aria-label="Add bids"
              disabled={busy || !!sending}
              onChange={(e) => {
                void send(e.target.files, `bidder=${encodeURIComponent(bidder)}`);
                e.target.value = "";
              }}
            />
          </div>
        </section>
      </div>
      <ChooseAi project={project} act={act} busy={busy} />
      {large && <Notice tone="stop">{large}</Notice>}
      {sending && <p role="status">Adding {sending}…</p>}

      {project.files.length > 0 && (
        <section className="card flex flex-wrap items-center gap-4 p-4">
          {waiting > 0 ? (
            <>
              <button className="btn-main" disabled={busy} onClick={() => act("POST", "prepare")}>
                Read {waiting} files
              </button>
              <p className="text-muted">
                {online
                  ? `Free. Happens on this website. A scanned page takes about 5 to 10 seconds, and up to ${online.scans} can be read.`
                  : "Free. Happens on this computer; nothing is sent anywhere."}
              </p>
            </>
          ) : (
            readable && (
              <>
                <button
                  className="btn-main"
                  disabled={busy}
                  onClick={async () => {
                    if (await act("POST", "suggest", { limit })) router.push(go("criteria"));
                  }}
                >
                  {project.criteria.length ? "Suggest the criteria again" : "Suggest the criteria"}
                </button>
                <p className="max-w-3xl text-muted">
                  <Sending
                    project={project}
                    what={`The text of the ${tender.length ? "tender" : "form the bids share"}`}
                    cost={project.cost.criteria}
                  />
                  {project.criteria.length > 0 && " This replaces the current criteria and results."}
                </p>
              </>
            )
          )}
        </section>
      )}

      {project.files.some((f) => f.role === "read") && (
        <Notice tone="warn">
          {project.ai === "local"
            ? "Files marked “Read” are read by the AI on this computer. "
            : `Files marked “Read” are sent to ${AI[project.ai].to} when you run an AI step. Use only documents you are allowed to share. `}
          Set anything private to “Leave out”.
        </Notice>
      )}

      {project.bidders.length === 1 && project.files.filter((f) => f.bidder !== null).length > 1 && (
        <Notice tone="warn">
          All the bid files were put under one bidder, “{project.bidders[0]}”. If they come from several bidders, use a
          zip with one folder for each, or start each file name with the bidder, such as BID-01_Certificate.pdf.
        </Notice>
      )}

      {groups.map(([name, files]) => (
        <section key={name} className="card overflow-x-auto">
          <h2 className="px-3 pt-3 font-bold">{name}</h2>
          <table className="grid-table">
            <thead>
              <tr>
                <th className="w-1/2">File</th>
                <th>Pages</th>
                <th>Size</th>
                <th>Use</th>
              </tr>
            </thead>
            <tbody>
              {files.map((f) => (
                <tr key={f.id}>
                  <td>
                    <span className="break-all">{f.name}</span>
                    {f.warnings.map((w) => (
                      <p key={w} className="mt-1 font-semibold text-review">
                        {w}
                      </p>
                    ))}
                  </td>
                  <td>
                    {f.pages ?? "–"}
                    {f.scanned > 0 && <span className="text-muted"> ({f.scanned} scanned)</span>}
                  </td>
                  <td>{size(f.size)}</td>
                  <td>
                    <select
                      className="field"
                      aria-label={`Use of ${f.name}`}
                      value={f.role}
                      disabled={busy}
                      onChange={(e) => act("POST", `files/${f.id}`, { role: e.target.value as FileRole })}
                    >
                      <option value="read">Read</option>
                      <option value="price">Price, keep closed</option>
                      <option value="skip">Leave out</option>
                    </select>
                    {f.reason && <p className="mt-1 text-xs text-muted">{f.reason}</p>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </Page>
  );
}
