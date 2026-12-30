# Changelog

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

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
