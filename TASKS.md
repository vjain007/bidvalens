# Tasks

Working plan for BidVaLens. Details for each phase are in `PROMPT.md`. After Phase 1, stories move to GitHub issues and this file keeps only phase-level status.

## Phase 0: Plan

- [x] `CLAUDE.md`, task list, open questions
- [x] Git repository on `main`, `.gitignore`, `.env.example`, `.editorconfig`, licence, changelog
- [x] Pre-commit hooks (Python active; app hooks start working when `app/` exists)
- [x] **Gate:** approved 27 December 2026

## Phase 1: Specs (`v0.1.0`)

- [x] `sources.md` and `decisions.md` first, so later specs can cite them
- [x] Discovery, personas, PRD (01–03)
- [x] 15–20 user stories with acceptance criteria (04)
- [x] Domain model, architecture (05, 06)
- [x] Evaluation plan, ROI model, risks (07–09)
- [x] Pilot, roadmap, demo script placeholder (10–12)
- [x] Consistency pass: story IDs, statuses and metric names match across documents
- [x] **Gate:** approved 27 December 2026, T1 only
- [ ] After approval: GitHub repository, labels, milestones, one issue per story, first CI workflow

## Phase 2: Synthetic data (`v0.2.0`)

- [x] `05b-synthetic-data-spec.md`
- [x] `T1.yaml`: criteria and preference rules
- [x] Fictional buyer and bidder names, checked against real entities
- [x] Bidder profiles with edge cases assigned, then golden labels derived from them
- [x] Tender documents, bid documents, price bids; scan simulation; Hindi pages
- [x] Tests: same seed gives same output; every edge case is present; price bids meet the four design conditions
- [x] **Gate:** five sample bidders and the label file

## Phase 3: Evaluation engine (`v0.3.0`)

- [x] Ingest, OCR with word boxes, document classifier
- [x] Model adapter (`replay`, `openai_compatible`) and baseline extractor
- [ ] Anthropic adapter (not needed for the demo)
- [x] Rules, confidence and status, safety checks
- [x] Ranking and preference engine with full unit tests
- [x] Guard test: the pipeline cannot read `data/labels/`
- [x] Read price bids of qualifying bidders only
- [x] Real run on the 24 reporting bids, cached results, first accuracy report with error analysis
- [x] Precomputed results for clarification replies
- [x] **Gate**

## Phase 4: Core app (`v0.4.0`)

- [x] App shell: roles, simulated clock, footer, local storage, reset
- [x] Screens 1–4: tenders, setup, intake, matrix
- [x] Screen 5: finding review with highlighted evidence
- [x] Screens 6–8: clarifications, report and price bids, defensibility record and audit log
- [ ] **Gate:** T1 end to end. A usable demo exists here.

## Phase 4b: Upload your own tender (local only)

- [x] Intake, private storage, local server, screens, tests with a stand-in AI
- [x] Choice of AI: OpenAI, hosted open model, local model (US-38). The last two are untested on real models
- [x] Same screens and finish as the sample tenders (D57 to D59)
- [x] First run on a real public tender, marked against its official result (`docs/upload-first-run.md`)
- [x] Three fixes, and a second real tender with 7 bids (24 of 49 weaknesses before the fixes, 20 after)
- [x] Limit the ticked-agreement rule to terms, recognise more headings, flag "no experience"
- [ ] Rerun both tenders to measure those changes (needs approval of the cost)
- [ ] **Gate**

## Phase 4c: Energy audit tender (QCBS) and guidance

- [x] Specification, trimmed to one journey: `docs/14-indian-evaluation-steps.md`
- [x] T2 tender, 6 bids and labels
- [x] Fee and validity checks, QCBS ranking, low-price flag
- [x] App: tender button, quality marks, combined ranking, low-price decision
- [x] App: guidance on every screen, both tenders
- [x] AI reading of the 6 bids: 24 of 24 on the first run, $0.016
- [x] Owner's feedback: sign-in by role (US-33), security breach (US-34), cited preferences (US-35), own tender on the main screen (US-36)
- [ ] **Gate**

Parked: private test on a real Indian tender.

## Phase 5: ROI dashboard (`v0.5.0`)

- [x] Savings by tender with unit tests and editable assumptions (replaces the ROI simulator, D54)
- [x] README and `setup.cmd` for a new user (brought forward from Phase 7)
- [ ] **Gate**

## Phase 6: Quality (`v0.6.0`)

- [ ] Metrics, calibration, edge-case breakdown, error browser
- [ ] Regression thresholds in CI; Playwright officer flow; traceability matrix
- [ ] **Gate**

## Phase 7: Polish and deploy (`v1.0.0`)

- [ ] Guided tour, "How this was built", demo script, one-pager, case study, talk track
- [ ] Deploy, README, scan for real names, release

## Questions for the owner

### Answered

Product name, scoring of review cases, L1's category, preference order, T1 values, dealer edge case, equal shares among small firms, T2 deferred. See `docs/decisions.md`.

### Still open

- First-hand officer observations that could replace an `[ASSUMPTION]`.

### Needed before Phase 3

5. **Model and budget.** Done: OpenAI, about $0.32 spent.

### Can wait

6. **What is public?** Should `PROMPT.md` and `interview-talk-track.md` be in the public repository? *Suggestion: keep the talk track private. Decide on `PROMPT.md` before the first push, because removing it later means rewriting history.*
7. **Hosting:** Vercel or Netlify? *Suggestion: Vercel, since the app is Next.js.*
8. **LinkedIn URL** for the README author section.

## Owner setup

Only what was not found on this computer. If something is already installed, give its path instead of reinstalling it.

- [ ] GitHub CLI: `winget install GitHub.cli`, then `gh auth login` (before the first push)
- [ ] Tesseract with Hindi language data (before Phase 3)
- [ ] Node 24 or 22.13+ (before Phase 4); the installed 23.3 is not supported by ESLint 10
