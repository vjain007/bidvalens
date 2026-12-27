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
- [ ] **Gate:** owner reviews `docs/`
- [ ] After approval: GitHub repository, labels, milestones, one issue per story, first CI workflow

## Phase 2: Synthetic data (`v0.2.0`)

- [ ] `05b-synthetic-data-spec.md`
- [ ] `T1.yaml`: criteria and preference rules
- [ ] Fictional buyer and bidder names, checked against real entities
- [ ] Bidder profiles with edge cases assigned, then golden labels derived from them
- [ ] Tender documents, bid documents, price bids; scan simulation; Hindi pages
- [ ] Tests: same seed gives same output; every edge case is present; price bids meet the four design conditions
- [ ] **Gate:** five sample bidders and the label file

## Phase 3: Evaluation engine (`v0.3.0`)

- [ ] Ingest, OCR with word boxes, document classifier
- [ ] Model adapter (`replay`, `anthropic`, `openai_compatible`) and baseline extractor
- [ ] Rules, confidence and status, safety checks
- [ ] Ranking and preference engine with full unit tests
- [ ] Guard test: the pipeline cannot read `data/labels/`
- [ ] Real run, cached results, first accuracy report with error analysis
- [ ] Precomputed results for clarification replies
- [ ] **Gate**

## Phase 4: Core app (`v0.4.0`)

- [ ] App shell: roles, simulated clock, footer, local storage, reset
- [ ] Screens 1–4: tenders, setup, intake, matrix
- [ ] Screen 5: finding review with highlighted evidence
- [ ] Screens 6–8: clarifications, report and price bids, defensibility record and audit log
- [ ] **Gate:** T1 end to end. A usable demo exists here.

## Phase 5: ROI dashboard (`v0.5.0`)

- [ ] Formulas with unit tests, inputs, three presets, four charts
- [ ] **Gate**

## Phase 6: Quality (`v0.6.0`)

- [ ] Metrics, calibration, edge-case breakdown, error browser
- [ ] Regression thresholds in CI; Playwright officer flow; traceability matrix
- [ ] **Gate**

## Phase 7: Polish and deploy (`v1.0.0`)

- [ ] Guided tour, "How this was built", demo script, one-pager, case study, talk track
- [ ] Deploy, README, scan for real names, release

## Questions for the owner

### Phase 1 review

1. **T1 values** in `docs/05-domain-model.md`: do the quantity, estimate and thresholds look sensible to you?
2. **Extra edge case (D10):** may I add a dealer who wrongly claims the small-enterprise exemption?
3. **Preference rule for several small enterprises:** equal shares (newest manual) is the default. Agreed?
4. **Officer observations:** anything first-hand that can replace an `[ASSUMPTION]`?

Answered: product name, scoring of review cases, L1's category, order of preferences (D3 to D6).

### Needed before Phase 3

5. **Model and budget.** Replay mode needs one real run. Which provider, and what spending limit? T1 alone could be a few thousand pages, more with two extraction passes.

### Can wait

6. **What is public?** Should `PROMPT.md` and `interview-talk-track.md` be in the public repository? *Suggestion: keep the talk track private. Decide on `PROMPT.md` before the first push, because removing it later means rewriting history.*
7. **Hosting:** Vercel or Netlify? *Suggestion: Vercel, since the app is Next.js.*
8. **LinkedIn URL** for the README author section.

## Owner setup

Only what was not found on this computer. If something is already installed, give its path instead of reinstalling it.

- [ ] GitHub CLI: `winget install GitHub.cli`, then `gh auth login` (before the first push)
- [ ] Tesseract with Hindi language data (before Phase 3)
- [ ] Node 24 or 22.13+ (before Phase 4); the installed 23.3 is not supported by ESLint 10
