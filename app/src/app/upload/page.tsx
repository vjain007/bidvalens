"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Notice, Page } from "@/components/ui";
import { useStore } from "@/lib/store";
import { tooBig, UPLOAD_SITE, useOnline } from "@/lib/online";
import { askReset, call } from "@/lib/upload";
import { Enter, FreeLimits, SampleFiles, SampleOnly } from "./enter";

interface Listed {
  id: string;
  name: string;
  created: string;
  bidders: number;
  files: number;
}

const STEPS = [
  ["Add the documents", "The tender, and the bids it received."],
  ["Agree the criteria", "The AI lists what the tender asks for. You correct and confirm the list."],
  ["Evaluate the bids", "The AI finds each bidder's answer and marks the page. You accept or override it."],
  ["Approve and open prices", "The chair approves your report. Only then can the prices be opened."],
];

export default function Uploads() {
  const router = useRouter();
  const { role, signOut } = useStore();
  const [ready, setReady] = useState<"asking" | "yes" | "no">("asking");
  const [list, setList] = useState<Listed[]>([]);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState("");
  /** A tender that was created although one of its files was refused. */
  const [made, setMade] = useState("");
  const online = useOnline();
  const [entered, setEntered] = useState(false);
  const locked = !!online && !online.entered && !entered;

  useEffect(() => {
    // On the public site there is no program behind the page, so this request fails and the page says so.
    call<Listed[]>("GET", "projects").then(
      (found) => {
        setList(found);
        setReady("yes");
      },
      () => setReady("no"),
    );
  }, [entered]);

  /** Create the tender, then add the chosen files one by one. If a file is refused, the rest is kept. */
  async function create(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const chosen = new FormData(e.currentTarget);
    const files = (["tender", "bids"] as const).flatMap((part) =>
      chosen.getAll(part).flatMap((f) => (f instanceof File && f.size ? [{ part, file: f }] : [])),
    );
    const large = files.map(({ file }) => tooBig(online, file)).find(Boolean);
    setMade("");
    setError(large ?? "");
    if (large) return;
    setSending("Creating the tender…");
    let id = "";
    try {
      id = (await call<{ id: string }>("POST", "projects", { name })).id;
      for (const { part, file } of files) {
        setSending(`Adding ${file.name}…`);
        await call(
          "PUT",
          `projects/${id}/files?name=${encodeURIComponent(file.name)}&${part === "tender" ? "part=tender" : "bidder="}`,
          file,
        );
      }
      router.push(`/upload/tender/?id=${id}`);
    } catch (problem) {
      setError((problem as Error).message);
      setMade(id);
      setSending("");
    }
  }

  async function reset(item: Listed) {
    if (!askReset(item.name)) return;
    try {
      await call("POST", `projects/${item.id}/reset`, { by: role });
      router.push(`/upload/tender/?id=${item.id}`);
    } catch (problem) {
      setError((problem as Error).message);
    }
  }
  async function remove(item: Listed) {
    if (!confirm(`Delete "${item.name}" with all its files, results and decisions? This cannot be undone.`)) return;
    try {
      await call("DELETE", `projects/${item.id}`);
      setList(list.filter((p) => p.id !== item.id));
    } catch (problem) {
      setError((problem as Error).message);
    }
  }

  if (ready === "asking" || online === undefined) return <p className="text-muted">Loading…</p>;
  if (locked) return <Enter online={online} onEnter={() => setEntered(true)} />;
  if (ready === "no")
    return (
      <Page title="Test your own tender">
        <Notice>
          <strong>Uploading is on a separate website, for invited people.</strong> This copy shows the sample tenders
          only.{" "}
          <a href={`${UPLOAD_SITE}/upload/`} className="font-semibold text-brand underline">
            Open the upload website
          </a>{" "}
          and enter your invite code. It has sample files to try.{" "}
          <Link href="/" className="text-brand underline">
            Go to the sample tenders
          </Link>
        </Notice>
      </Page>
    );
  return (
    <Page
      title="Test your own tender"
      intro="Add a tender and its bids. BidVaLens lists what the tender asks for, then finds each bidder's answer and shows the page."
    >
      <ol className="grid gap-3 md:grid-cols-4">
        {STEPS.map(([title, text], i) => (
          <li key={title} className="border-l-4 border-brand pl-3">
            <strong>
              {i + 1}. {title}.
            </strong>{" "}
            {text}
          </li>
        ))}
      </ol>
      {role !== "officer" && (
        <Notice tone={list.length ? undefined : "warn"}>
          <p>
            Only the evaluation officer can add or delete a tender.{" "}
            {list.length ? "Open one below to see it." : "None has been added yet, so there is nothing to see."}
          </p>
          <button className="btn-main mt-2" onClick={() => signOut("officer")}>
            Sign in as the evaluation officer
          </button>
        </Notice>
      )}
      {online && <SampleOnly />}
      {!!online?.samples.length && role === "officer" && <SampleFiles online={online} />}
      {online && <FreeLimits online={online} />}
      {role === "officer" && (
        <form onSubmit={create} className="card space-y-4 p-5" aria-label="Add a tender">
          <h2 className="text-base font-bold">Add a tender</h2>
          <label className="block max-w-xl font-semibold">
            Tender name
            <input
              className="field mt-1 block w-full font-normal"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={200}
            />
          </label>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="block rounded border border-dashed border-line p-4 font-semibold">
              Tender documents
              <span className="mb-3 mt-1 block font-normal text-muted">
                The rules the bidders had to follow. PDF, Word, Excel or zip.
              </span>
              <input type="file" name="tender" multiple accept=".pdf,.docx,.xlsx,.zip" className="font-normal" />
            </label>
            <label className="block rounded border border-dashed border-line p-4 font-semibold">
              Bids
              <span className="mb-3 mt-1 block font-normal text-muted">
                One zip for each bidder, or one zip with a folder for each. Separate files can be added on the next
                screen.
              </span>
              <input type="file" name="bids" multiple accept=".zip" className="font-normal" />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button className="btn-main" disabled={!!sending}>
              Create and add files
            </button>
            <p className="text-muted" role="status">
              {sending ||
                (online
                  ? "Free. Next, the files are read here, and you see each AI step before it runs."
                  : "Free. Files stay on this computer. Next, you choose which AI reads them, and see where the text goes and the cost first.")}
            </p>
          </div>
        </form>
      )}
      {error && (
        <Notice tone="stop">
          {error}{" "}
          {made && (
            <Link href={`/upload/tender/?id=${made}`} className="font-semibold text-brand underline">
              Open the tender with the files added so far
            </Link>
          )}
        </Notice>
      )}
      {list.length > 0 && (
        <section className="card overflow-x-auto">
          <table className="grid-table">
            <thead>
              <tr>
                <th>Tender</th>
                <th>Bidders</th>
                <th>Files</th>
                <th>Added</th>
                <th>
                  <span className="sr-only">Reset or delete</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id}>
                  <td>
                    <Link href={`/upload/tender/?id=${p.id}`} className="font-semibold text-brand underline">
                      {p.name}
                    </Link>
                  </td>
                  <td>{p.bidders}</td>
                  <td>{p.files}</td>
                  <td>{new Date(p.created).toLocaleDateString("en-IN", { dateStyle: "medium" })}</td>
                  <td className="text-right">
                    {role === "officer" && (
                      <span className="inline-flex gap-2">
                        <button className="btn px-2 py-0.5" onClick={() => reset(p)} aria-label={`Reset ${p.name}`}>
                          Reset
                        </button>
                        <button className="btn px-2 py-0.5" onClick={() => remove(p)} aria-label={`Delete ${p.name}`}>
                          Delete
                        </button>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </Page>
  );
}
