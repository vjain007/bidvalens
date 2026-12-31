# Changelog

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.1.0] - 2026-12-31

### Added

- Second sample tender for the upload page, with clear download buttons. The code page says that samples are available.
- Past works are compared with the tender's alternatives (such as three small or one large) by code.
- A cited page with an empty signature space goes to a person, even if the AI accepts it.

### Changed

- The suggested criteria are shorter: repeats and clauses that no bid can show are unticked and set apart, each with its reason. A rule the AI listed itself is never left out as needless.

### Fixed

- A quoted table row was reported as not printed when one of its words appeared earlier on the page.

## [1.0.0] - 2026-12-31

### Added

- Price files with quantity, unit rate and amount are multiplied out by code, and a wrong total is flagged.
- Sign-in says that the evaluation officer goes first, so nobody lands in a role with nothing to do (tester feedback).
- Uploaded tenders can be reset: the files stay, and the results, decisions and log are cleared.
- Uploaded tenders reach a result: a gap between two totals is explained, the tender's rule is quoted, the chair settles each price, and the lowest valid bid is shown.
- Free online version of uploading, for invited people: private spaces, size limits, a daily AI limit and sample files. Runs on Google Cloud Run in Mumbai (`docs/16-online-version.md`).
- AI accuracy page: the first blind run, its three mistakes, results by rule and difficult case, and how sure the AI was.
- "How this was built" page, two-minute video, picture guide, one-page summary, case study and demo script.
- Automatic checks on GitHub, and a table linking each user story to its tests.
- Introduction before sign-in: what the software does, how it works and how to use the demo.
- Sample tenders can be finished by a newcomer: two checks to try, then one button fills in the rest as marked samples. The next step stays in sight while scrolling.
- Time saved page: officer hours saved, and their worth in rupees, on each sample and uploaded tender, with editable assumptions.
- README with setup and user steps, and `setup.cmd` for a new computer.
- Energy audit tender (T2), decided on quality and price (QCBS), with tender fee, bid validity and low-price checks. One button switches tenders.
- Clarification letters can be emailed for real, and the reply appears in the app (local only).
- Simulated sign-in for three roles, each with its own screens. The log names the person.
- Rejecting or keeping a bid that hides text aimed at the AI, after asking the bidder.
- Sources for both price preferences, on screen and in the download.
- "Your own tender" beside the sample tenders.
- Step-by-step guidance on every screen, and `start-demo.cmd`.
- First score of the upload version on a real public tender (`docs/upload-first-run.md`).
- Local program to upload and check your own tender and bids (now part of `start-demo.cmd`).
- App for T1: criteria, bids, evaluation, evidence review, clarifications, report, price comparison, records and audit log (Phase 4).
- Evaluation engine: scan reading, two AI readings compared, no-AI baseline, rules, safety checks, preference allocation and a marking program, and a first accuracy report (Phase 3).
- Synthetic data for T1: tender documents, 36 bids, price bids, clarification replies and golden labels (Phase 2).
- Phase 1 specifications in `docs/`, with a plain-language primer.
- Project brief, agent guidance, task list and repository tooling (Phase 0).

- Choice of AI for uploaded tenders: OpenAI, an open source model at a hosting company, or one on this computer (Ollama).

### Changed

- Each new browser tab starts the samples from the beginning. "Start over for a new visitor" does the same.
- The demo date and its day buttons left the top bar. Clarifications now has one button that skips to the reply deadline.

### Changed (uploads)

- Uploaded tenders now look and work like the samples: same menu, guide, results table, evidence screen and wording.
- They also finish the same way: clarification letters, the officer's recommendation, the chair's approval, opened prices, a printed report, records and a log.

### Fixed (uploads)

- Fewer false alarms: a document that is only mentioned, a code misread from a scan, and a guarantee period judged without the due date.
- Marks and the due date in very long tenders are now read to the last page.
- The spending limit now also works for a model whose price is not known.
- Opened price files are checked for totals that do not agree.

- A tender with very large drawings took over half an hour to read and looked stuck. Drawings are now read at a sensible size, pages are shared between workers, and progress counts pages.
- Bids zipped in one folder are sorted by the bidder's mark in the file names. If only one bidder is found, the page says so.
- Price files with underscores in their names, such as `Portal_BoQ`, are now kept closed.
- "Disregard to the instructions", a common contract phrase, no longer raises a warning about text aimed at an AI.
