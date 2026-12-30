"use client";

import Link from "next/link";
import { Page } from "@/components/ui";
import { CODE, docUrl } from "@/lib/quality";

const STAGES: { title: string; text: string; docs: [string, string][] }[] = [
  {
    title: "Understand the problem",
    text: "Studied the public rules for government buying and where evaluation goes wrong: missed papers, disputes and delay.",
    docs: [
      ["Problem and discovery", "01-problem-and-discovery.md"],
      ["Sources", "sources.md"],
    ],
  },
  {
    title: "Know the people",
    text: "Described who uses it, what each must be able to prove, and what each must not be able to do.",
    docs: [["Personas", "02-personas-and-jtbd.md"]],
  },
  {
    title: "Decide what to build",
    text: "Wrote requirements and user stories with tests, and what was deliberately left out.",
    docs: [
      ["Requirements", "03-prd.md"],
      ["User stories", "04-user-stories.md"],
    ],
  },
  {
    title: "Plan how to measure it",
    text: "Set the accuracy targets before the AI read a single test bid, and which mistakes are worse.",
    docs: [["Evaluation plan", "07-evaluation-plan.md"]],
  },
  {
    title: "Think about what could go wrong",
    text: "Hidden instructions, unfair rejection, leaked prices and over-trust, each with a safeguard.",
    docs: [["Risks", "09-risks-and-responsible-ai.md"]],
  },
  {
    title: "Build, test and correct",
    text: "Invented the bids, built the engine and screens, tried them on a newcomer and on real documents, and logged every change of mind.",
    docs: [
      ["Architecture", "06-architecture.md"],
      ["Decision log", "decisions.md"],
      ["Accuracy report", "13-accuracy-report.md"],
    ],
  },
  {
    title: "Plan a real trial",
    text: "What a buyer should check on its own past tenders before trusting it, and what comes after.",
    docs: [
      ["Pilot", "10-pilot-and-gtm.md"],
      ["Roadmap", "11-roadmap.md"],
    ],
  },
];

const CHOICES = [
  [
    "Rules are ordinary code, not AI.",
    "The same facts always give the same result, and anyone can check the sum. The AI only reads.",
  ],
  ["No finding without proof.", "The AI must point to the words on the page. If it cannot, a person looks."],
  [
    "“Not sure” is a proper answer.",
    "An AI that must always decide will sometimes guess. This one may ask, and we count how often it does.",
  ],
  [
    "The AI can be changed.",
    "The reading step works with a paid AI or an open source one, because government buyers may not let papers leave their building.",
  ],
];

export default function About() {
  return (
    <Page
      title="How this was built"
      intro="BidVaLens is a portfolio project: a working prototype that follows the full path of an AI product, from the problem to a plan for a real trial."
      actions={
        <a className="btn" href={CODE}>
          See the code
        </a>
      }
    >
      <ol className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {STAGES.map((s, i) => (
          <li key={s.title} className="card flex flex-col p-4">
            <h2 className="font-bold">
              {i + 1}. {s.title}
            </h2>
            <p className="mt-1">{s.text}</p>
            <p className="mt-auto flex flex-wrap gap-x-4 pt-2">
              {s.docs.map(([label, file]) => (
                <a key={file} className="text-brand underline" href={docUrl(file)}>
                  {label}
                </a>
              ))}
            </p>
          </li>
        ))}
      </ol>
      <section className="card p-4" aria-labelledby="choices">
        <h2 id="choices" className="text-base font-bold">
          Four choices that shape it
        </h2>
        <dl className="mt-2 grid gap-x-8 gap-y-3 md:grid-cols-2">
          {CHOICES.map(([what, why]) => (
            <div key={what}>
              <dt className="font-semibold">{what}</dt>
              <dd className="text-muted">{why}</dd>
            </div>
          ))}
        </dl>
      </section>
      <p className="flex flex-wrap gap-2">
        <Link href="/accuracy/" className="btn">
          How accurate is the AI?
        </Link>
        <Link href="/" className="btn">
          Back to the tenders
        </Link>
      </p>
    </Page>
  );
}
