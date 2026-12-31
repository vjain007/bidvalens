"use client";

import { useState } from "react";
import { Notice, Page } from "@/components/ui";
import type { Online } from "@/lib/online";
import { call } from "@/lib/upload";

export function FreeLimits({ online }: { online: Online }) {
  return (
    <section className="card p-4" aria-label="Limits of the free version">
      <h2 className="font-bold">What the free version can take</h2>
      <dl className="mt-2 flex flex-wrap gap-x-10 gap-y-3">
        {[
          [`${online.scans} scanned pages`, `in one tender, and ${online.pages} pages in all`],
          [`${online.bidders} bidders`, "one tender at a time"],
          [`${online.upload} MB`, `for each file or zip, ${online.total} MB in all`],
          [`${online.hours} hours`, "then everything is deleted"],
        ].map(([what, more]) => (
          <div key={what}>
            <dt className="font-semibold">{what}</dt>
            <dd className="text-muted">{more}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3">
        <strong>Finish in one sitting.</strong> If nobody uses this site for about 15 minutes, it can switch off and
        your files are deleted early.
      </p>
    </section>
  );
}

/** Only invited people can upload, because the AI costs money and the files belong to someone. */
export function Enter({ online, onEnter }: { online: Online; onEnter: () => void }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await call("POST", "enter", { code });
      onEnter();
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
    }
  }
  return (
    <Page
      title="Test your own tender"
      intro="Uploading is open to invited people. The two sample tenders need no code."
    >
      <form onSubmit={send} className="card flex flex-wrap items-end gap-3 p-5" aria-label="Enter your code">
        <label className="font-semibold">
          Invite code
          <input
            className="field mt-1 block w-72 font-normal"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            autoComplete="off"
            required
          />
        </label>
        <button className="btn-main" disabled={busy}>
          Continue
        </button>
      </form>
      {error && <Notice tone="stop">{error}</Notice>}
      <SampleOnly />
      <FreeLimits online={online} />
    </Page>
  );
}

/** For visitors without documents of their own. */
export function SampleFiles() {
  return (
    <section className="card p-4" aria-label="Sample files">
      <h2 className="font-bold">No documents of your own? Use ours</h2>
      <p className="mt-1 text-muted">
        A floating solar plant tender with bids from five companies. Every document is made up for testing, even where
        it names a real organisation.
      </p>
      <ol className="mt-2 list-decimal space-y-1 pl-5">
        <li>
          <a className="font-semibold text-brand underline" href="/api/sample" download>
            Download the sample files
          </a>{" "}
          and unzip the folder once. Leave the zips inside it as they are.
        </li>
        <li>Below, type any tender name. For the tender, choose the PDF in “1 Tender”.</li>
        <li>For the bids, choose all five zips in “2 Bids”: one for each company.</li>
        <li>
          One bidder forgot a certificate. When the check finds it, write to that bidder under “Clarifications”. The
          answer is in “3 Bidder 4 reply”: paste its text there, look at the certificate, then decide.
        </li>
      </ol>
    </section>
  );
}

export function SampleOnly() {
  return (
    <Notice tone="warn">
      <strong>Use sample documents only.</strong> This is a prototype on a public web host. The files go to this
      website, and the AI steps send their text to an AI company. Do not upload anything confidential or anyone&apos;s
      personal papers.
    </Notice>
  );
}
