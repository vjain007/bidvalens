"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Notice, Page } from "@/components/ui";
import { call } from "@/lib/upload";

interface Listed {
  id: string;
  name: string;
  created: string;
  bidders: number;
  files: number;
}

export default function Uploads() {
  const router = useRouter();
  const [ready, setReady] = useState<"asking" | "yes" | "no">("asking");
  const [list, setList] = useState<Listed[]>([]);
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    // On the public site there is no program behind the page, so this request fails and the page says so.
    call<Listed[]>("GET", "projects").then(
      (found) => {
        setList(found);
        setReady("yes");
      },
      () => setReady("no"),
    );
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    try {
      const made = await call<{ id: string }>("POST", "projects", { name });
      router.push(`/upload/tender/?id=${made.id}`);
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

  if (ready === "asking") return <p className="text-muted">Loading…</p>;
  if (ready === "no")
    return (
      <Page title="Test your own tender">
        <Notice>
          Uploading works only when BidVaLens runs on your own computer. This copy of the site only shows the sample
          tender.{" "}
          <Link href="/" className="text-brand underline">
            Go to the sample tender
          </Link>
        </Notice>
      </Page>
    );
  return (
    <Page
      title="Test your own tender"
      intro="Add a tender and its bids. BidVaLens lists what the tender asks for, then finds each bidder's answer and shows the page."
    >
      <form onSubmit={create} className="card flex flex-wrap items-end gap-3 p-4">
        <label className="flex-1 font-semibold">
          Tender name
          <input
            className="field mt-1 block w-full font-normal"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={200}
          />
        </label>
        <button className="btn-main">Create</button>
      </form>
      {error && <Notice tone="stop">{error}</Notice>}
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
                  <span className="sr-only">Delete</span>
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
                    <button className="btn px-2 py-0.5" onClick={() => remove(p)} aria-label={`Delete ${p.name}`}>
                      Delete
                    </button>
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
