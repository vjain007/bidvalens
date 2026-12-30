"use client";

import { ABOUT } from "@/lib/guide";

const HOW = [
  {
    title: "1. The AI reads",
    text: "It finds the facts in each company's papers, even scans, and marks where they are on the page.",
    example: "Sales in 2023-24: ₹8.62 crore. Found on page 2 of the accounts.",
  },
  {
    title: "2. The software checks",
    text: "Fixed rules compare each fact with what the buyer asked for. The AI does no sums and picks no winner.",
    example: "Three-year average: ₹8.97 crore. The buyer asked for at least ₹4.80 crore, so it meets the rule.",
  },
  {
    title: "3. A person decides",
    text: "Nobody is passed or rejected until a named person says so. Every decision is recorded with its reason.",
    example: "Accepted by the evaluation officer, 23 Nov 2026.",
  },
];

const DO = [
  ["Confirm the rules", "that every company will be judged on."],
  ["Check the bids.", "Accept the clear results together, then try one or two unclear ones yourself."],
  ["Approve the result", "as the committee chair. You will switch to that person when asked."],
  ["Open the prices", "of the companies that passed. The others stay sealed."],
  ["See who wins and why,", "and save the record."],
];

/** The first screen: what this is, how it works and what the visitor will do. Can be opened again from the header. */
export function Welcome({ back, onStart }: { back: boolean; onStart: () => void }) {
  const start = (
    <button className="btn-main px-6 py-2.5 text-base" onClick={onStart}>
      {back ? "Back to the demo" : "Start the demo"}
    </button>
  );
  return (
    <main className="min-h-screen">
      <header className="bg-ink py-8 text-white">
        <div className="mx-auto max-w-5xl px-5">
          <p className="text-lg font-bold">BidVaLens</p>
          <h1 className="mt-3 text-2xl font-bold">Check company bids faster, with proof for every decision</h1>
          <p className="mt-2 max-w-3xl text-base text-white/85">
            When a government office buys something, it publishes a <strong>tender</strong>, and companies send in{" "}
            <strong>bids</strong>. Officers must then read hundreds of pages to see who meets the rules. BidVaLens does
            the reading, and leaves the decisions to people.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
            {start}
            <a className="underline" href="/guide/walkthrough.mp4" target="_blank" rel="noreferrer">
              Watch it first (2 minutes, no sound)
            </a>
            <a className="underline" href="/guide/picture-guide.pdf" target="_blank" rel="noreferrer">
              One-page picture guide
            </a>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-5xl space-y-7 px-5 py-7">
        <section aria-labelledby="how">
          <h2 id="how" className="text-lg font-bold">
            How it works
          </h2>
          <ol className="mt-3 grid gap-4 md:grid-cols-3">
            {HOW.map((h) => (
              <li key={h.title} className="card flex flex-col p-4">
                <h3 className="font-bold text-brand">{h.title}</h3>
                <p className="mt-1">{h.text}</p>
                <p className="mt-auto pt-3">
                  <span className="block rounded bg-brand-soft px-3 py-2">
                    <span className="block text-xs text-muted">Example</span>
                    {h.example}
                  </span>
                </p>
              </li>
            ))}
          </ol>
        </section>
        <div className="grid gap-7 md:grid-cols-2">
          <section aria-labelledby="do">
            <h2 id="do" className="text-lg font-bold">
              What you will do
            </h2>
            <p className="mt-1">
              You play the officer checking the bids for a refinery. You need no knowledge of tenders.
            </p>
            <ol className="mt-2 list-decimal space-y-1 pl-5">
              {DO.map(([what, more]) => (
                <li key={what}>
                  <strong>{what}</strong> {more}
                </li>
              ))}
            </ol>
          </section>
          <section aria-labelledby="use">
            <h2 id="use" className="text-lg font-bold">
              How to find your way
            </h2>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>
                Follow <strong>What to do now</strong> at the top of each screen. If you scroll down, it follows you.
              </li>
              <li>
                Not sure where to click? Press <strong>Take me there</strong> or <strong>Show me where</strong>.
              </li>
              <li>
                Short of time? Press <strong>Fill in the other checks for me</strong>.
              </li>
              <li>
                Open this page again with <strong>How it works</strong> in the top bar.
              </li>
            </ul>
            <details className="mt-3">
              <summary className="font-semibold text-brand">Two words to know</summary>
              <dl className="mt-1 space-y-0.5">
                {ABOUT["/"].words.map(([word, meaning]) => (
                  <div key={word}>
                    <dt className="inline font-semibold">{word}:</dt> <dd className="inline">{meaning}.</dd>
                  </div>
                ))}
              </dl>
            </details>
          </section>
        </div>
        <p className="border-t border-line pt-3 text-xs text-muted">
          Concept prototype. Every company, person, document and number in the sample tenders is invented.
        </p>
      </div>
    </main>
  );
}
