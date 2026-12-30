# 3. Product requirements

**Vision:** every bid checked in full, every finding backed by its page, every decision made and explained by a person.

## Goals and non-goals

| Goals | Non-goals |
| --- | --- |
| Shorten technical evaluation without lowering its standard | Automatic rejection or award |
| Make each finding verifiable in seconds | Scoring bidders beyond the published criteria |
| Leave an audit-ready record as a by-product | Replacing the e-tender portal |
| Report quality honestly | Claiming accuracy on real bids |

## Scope

| Must | Should | Could | Won't (now) |
| --- | --- | --- | --- |
| T1 from setup to comparative statement | T2, a consultancy tender judged by QCBS | Reverse auction placeholder | Live portal or GeM connection |
| Evidence view, override, clarifications | Guided tour | Hindi interface | Real logins |
| Defensibility record and audit log | Sensitivity and break-even charts | Startup relaxations | Real bid documents in the public demo (local testing only, D29) |
| Quality page and savings page | Error browser | | Tender drafting |

## Functional requirements

| ID | Requirement | Stories |
| --- | --- | --- |
| F1 | Show the tender's criteria as editable rules that an officer confirms before evaluation | US-01, US-02 |
| F2 | Show processing status, scan quality and warnings for each bid | US-03, US-04 |
| F3 | Give each bidder and criterion a status, reason, confidence and evidence | US-05, US-06, US-08 |
| F4 | Record accept or override; an override needs a reason | US-07 |
| F5 | List gaps, say which can be clarified, draft the request and re-evaluate the reply | US-09, US-10, US-11 |
| F6 | Produce a technical report for the chair to approve | US-12 |
| F7 | Open prices only for qualified bidders, after approval | US-13 |
| F8 | Rank and apply preferences with every step shown | US-14, US-15 |
| F9 | Export the comparative statement and a record for each bidder | US-15, US-16 |
| F10 | Keep an append-only log, locked at approval | US-17 |
| F11 | Show measured quality, and the savings on each tender with editable assumptions | US-18, US-19 |
| F12 | Reset the demo | US-20 |
| F13 | Choose the winner by L1 or QCBS, as the tender's settings say | US-26, US-27, US-28 |
| F14 | Check the tender fee and bid validity before eligibility | US-29 |
| F15 | Flag an abnormally low price for the committee to decide | US-30 |
| F16 | Guide the user through every step on every screen | US-32 |
| F17 | Sign-in with a role for each person (simulated) | US-33 |
| F18 | Ask about, then reject or keep, a bid that hides text for the AI | US-34 |
| F19 | Cite the source of each price preference | US-35 |
| F20 | Add your own tender from the main screen | US-36 |
| F21 | Email a clarification for real and show the reply (local only) | US-37 |

F13 to F16 are specified in `14-indian-evaluation-steps.md`.

## Statuses

| Internal | Shown as | Meaning |
| --- | --- | --- |
| PASS | Meets | Evidence found and the rule is satisfied |
| FAIL | Does not meet | Evidence found and the rule is not satisfied |
| MISSING | Missing | No evidence found for this criterion |
| NEEDS_REVIEW | Needs review | Uncertain, conflicting or a matter of judgement |

These are recommendations. A bidder becomes "not qualified" only through an officer's action.

## When the AI is uncertain or wrong

| Situation | Behaviour |
| --- | --- |
| Low confidence | "Needs review", with the reason. Never Meets or Does not meet |
| Two documents disagree | Show both values side by side; do not choose |
| Value has no matching text on the page | Discard it and treat it as not found |
| Text that tries to instruct the AI | Flag it on the bid; evaluate the remaining content as usual |
| Non-English evidence | Show the original beside the translation |
| Officer disagrees | Their decision stands; the original finding stays in the log |

## Success metrics

Prototype targets are `[ASSUMPTION]`. Details are in `07-evaluation-plan.md`.

| Metric | Prototype target | Pilot measure |
| --- | --- | --- |
| Wrong "Meets" among decided findings | 2% or less | Same, on a sample of real bids |
| Decided findings that are correct | 95% or more | 95% or more |
| Findings sent to review | 15–30% | Falling, with no rise in errors |
| Findings with a correct evidence page | 95% or more | 95% or more |
| Officer hours per bid | Modelled only | Compared with a measured baseline |

**Guardrail:** a very low override rate is a warning as well as a success. It may mean officers have stopped checking.

## Dependencies

A model provider for one real run, Tesseract with Hindi data, and fonts that support Devanagari and may be redistributed.

## Open questions

1. Which model and spending limit for the real run? (Phase 3)
2. What first-hand officer input can replace the assumptions?
3. What should be public? Decided: the owner's brief stays private.
