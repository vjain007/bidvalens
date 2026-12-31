# BidVaLens

[![Checks](https://github.com/vjain007/bidvalens/actions/workflows/checks.yml/badge.svg)](https://github.com/vjain007/bidvalens/actions/workflows/checks.yml)

A working prototype of AI-assisted tender evaluation for Indian public-sector buyers.

When a government buyer asks for bids, officers may read hundreds of pages to find out who qualifies. BidVaLens reads the bids, checks them against the published rules and shows the exact place each finding came from. **The AI reads, ordinary code calculates, and a person decides.**

**[Try the live demo](https://bidvalens-879321992143.asia-south1.run.app/)**. It needs no account and nothing to install. The online copy has the two sample tenders. Uploading your own tender works there with an invite code, or on your own computer (see below).

Short of time? Watch the [two-minute video](https://bidvalens-879321992143.asia-south1.run.app/guide/walkthrough.mp4), or read the [one-page summary](docs/one-pager.md), the [picture guide](app/public/guide/picture-guide.pdf) or the [case study](docs/case-study.md).

> Concept prototype. Every company, person, document and number in the sample tenders is invented. It is not a product, and its results are not legal or procurement advice.

## What it looks like

**Clear results are accepted together. The rest go to a person.**

![A table of bidders and rules, with a guide that says what to do next](docs/images/evaluation.png)

**Every finding shows its place in the document.** This bidder supplied cast iron valves, and the tender asks for cast steel, so an officer must judge.

![A finding on the left and the marked purchase order on the right](docs/images/evidence.png)

**Prices open only after the technical result is approved, and every sum is shown.**

![The recommended order and all opened prices](docs/images/award.png)

## How it works

1. **The AI reads** each bid twice, including scans and Hindi pages, and must point to the words it relied on.
2. **Ordinary code calculates**: limits, dates, rankings and legal preferences. The AI never picks a winner.
3. **People decide**: unclear or missing items go to an officer, the committee chair approves, and the log keeps every reason.

## Start it (Windows)

You need two free tools:

| Tool | Why | Get it |
| --- | --- | --- |
| Node.js 24 or later | Builds the screens | [nodejs.org](https://nodejs.org) |
| uv | Runs the Python part, and installs Python if needed | [docs.astral.sh/uv](https://docs.astral.sh/uv/getting-started/installation/) |

1. Double-click **`setup.cmd`**. Do this once. It takes a few minutes and needs the internet.
2. Double-click **`start-demo.cmd`**. Your browser opens http://localhost:4173.
3. Keep the small black window open while you use the app. Close it to stop.

The sample tenders need no account, no key and no payment.

<details>
<summary>Mac or Linux (not tested)</summary>

```bash
cd pipeline && uv sync && uv run python -m generate --tender T1
cd ../app && npm ci && npm run build
cd ../pipeline && uv run python -m upload
```

</details>

## Use it

A guide at the top of every tender screen says what to do next, why, and what the terms mean.

### 1. Sign in

Press **Continue with single sign-on** and choose a person. No password is asked, because the sign-in is only simulated.

| Person | Can do |
| --- | --- |
| Evaluation officer | Check bids, write to bidders, record quality marks, upload tenders |
| Committee chair | Approve the report, open prices, decide on low prices |
| Auditor | Read all the sample tender screens, change nothing |

### 2. Try the valve tender first (36 bids)

The lowest price wins, with legal preferences for small firms and local suppliers. Look out for B19, which hides a message telling the AI to pass it. The guide leads you through two checks, then **Fill in the other checks for me** adds sample decisions so you can go on. Uploaded tenders have no such button.

### 3. Then the energy audit (6 bids)

Quality counts for 70% and price for 30%.

1. As the **officer**, press **Start** and confirm the rules.
2. Accept the clear results together. Then ask B06 for its missing fee receipt, and decide on B04, whose offer ends too early.
3. Confirm the quality marks. B03 is below the minimum, so its price stays sealed.
4. Sign in as the **chair** when the guide asks. Approve the report and open the prices.
5. Decide whether to accept B02's unusually low price. Your answer changes who wins.

### 4. Test your own tender

Open the **Your own tender** tab as the officer. Name the tender, then add its documents and one zip for each bidder. From there the screens are the same as in the samples: check the results, send the report, then sign in as the chair to approve it and open the prices. The chair then settles one price for each bidder and records the result. Choose which AI reads it; each choice needs a short setup (see below). The app shows the expected cost and the spending limit before each AI step.

**Use only documents you are allowed to share.** They stay on your computer, but AI steps send their text to OpenAI or the hosting company you chose. Only the local AI sends nothing.

### 5. See the time saved

When a tender is ready for sign-off, the report screen shows the estimated officer time saved, and the printed report ends with the same note. **How this is estimated** opens every tender side by side. It adds your own tenders once their bids are checked. It leaves out the cost of the software. The times and hourly cost are assumptions that you can change.

## Optional settings

Copy `.env.example` to `.env` and fill in what you need. Never share or commit `.env`.

| For | Settings |
| --- | --- |
| Reading your own tenders with OpenAI | `MODEL_PROVIDER=openai_compatible`, `OPENAI_COMPATIBLE_BASE_URL=https://api.openai.com/v1`, `OPENAI_COMPATIBLE_API_KEY`, `OPENAI_COMPATIBLE_MODEL` |
| Reading them with an open source model at a hosting company | `OPEN_MODEL_BASE_URL`, `OPEN_MODEL_API_KEY`, `OPEN_MODEL_NAME`, `OPEN_MODEL_PRICES`. The company must accept OpenAI-style requests with a JSON schema |
| Reading them with an open source model on this computer | Install [Ollama](https://ollama.com), download a model with `ollama pull`, and put its name in `LOCAL_MODEL_NAME` |
| Sending real clarification emails | `AGENTMAIL_INBOX`, `AGENTMAIL_API_KEY` from [AgentMail](https://agentmail.to) |
| Reading scanned pages you upload | [Tesseract](https://github.com/tesseract-ocr/tesseract), with the `eng` and `hin` language files in `%LOCALAPPDATA%\bidvalens\tessdata` |

To test email, open **Clarifications**, type an address you can open, press **Send by email** and reply to the letter. Your reply appears in the app.

## How accurate is it?

On 24 invented bids it had not seen, the AI was right in **98.3%** of the checks it decided (175 of 178), and it wrongly passed none. It sent 7.3% of all checks to a person.

| First run, settings fixed beforehand | AI | Simple program, no AI |
| --- | --- | --- |
| Right when it decided | 175 of 178 | 150 of 151 |
| Bidders wrongly passed | 0 | 0 |
| Left to a person | 14 of 192 | 41 of 192 |

Two of the eight rules missed the 95% target. **This does not predict accuracy on real bids**, which vary far more. The app's **AI accuracy** page shows every mistake. The full method is in the [accuracy report](docs/13-accuracy-report.md).

## Limits

- The sign-in is simulated and protects nothing. A real product needs a server and the buyer's own sign-in service.
- Uploads and real email work only on the computer that runs the app.
- Email replies are shown but not read by the AI, and their attachments are not opened.
- An expert should confirm some rules before real use. They are marked `[ASSUMPTION]` in [the sources](docs/sources.md).

## If something goes wrong

| Problem | Try |
| --- | --- |
| "Run setup.cmd first" | Double-click `setup.cmd` and wait for "Ready" |
| Setup says Node.js is missing or too old | Install version 24 or later, then run `setup.cmd` again |
| The page does not open | Check that the black window is still open. Another program may be using port 4173 |
| You want a clean start for a new visitor | Open the address in a new tab, or **Demo controls**, then **Start over for a new visitor**. Closing the tab clears the sample tenders, not your uploads |

## What this project shows

| Product skill | Where to look |
| --- | --- |
| Finding and framing the problem | [Discovery](docs/01-problem-and-discovery.md), [personas](docs/02-personas-and-jtbd.md) |
| Requirements and scope | [Requirements](docs/03-prd.md), [user stories](docs/04-user-stories.md) |
| Measuring an AI honestly | [Plan](docs/07-evaluation-plan.md), [results](docs/13-accuracy-report.md) |
| Responsible AI | [Risks and safeguards](docs/09-risks-and-responsible-ai.md) |
| Trade-offs and changes of mind | [Decision log](docs/decisions.md) |
| Taking it to market | [Pilot plan](docs/10-pilot-and-gtm.md), [savings model](docs/08-roi-model.md), [roadmap](docs/11-roadmap.md) |

## For developers

| Folder | What is in it |
| --- | --- |
| `app/` | The screens (Next.js, exported as static files) |
| `pipeline/` | Sample data, document reading, rules, marking and the local program (Python) |
| `data/` | Rules for each tender, sample documents, answers and results |
| `docs/` | Specifications, decisions and sources. Start with the [primer](docs/00-primer.md) |

[How it fits together](docs/06-architecture.md) has a diagram, and [this table](docs/15-traceability.md) links each user story to its tests. Commands for tests and development are in [CLAUDE.md](CLAUDE.md). The code is under the [MIT licence](LICENSE); fonts have their own licences beside them.
