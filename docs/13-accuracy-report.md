# 13. First accuracy report (T1)

Run on 27 December 2026 with OpenAI `gpt-6-luna`. The method is in `07-evaluation-plan.md`. All bids are synthetic, so **these numbers do not predict accuracy on real bids**.

## Result to quote

The first run on the 24 reporting bids, with settings frozen beforehand (Git tag `first-reporting-run`).

| Metric | AI | Baseline without AI | Target |
| --- | --- | --- | --- |
| Correct when it decided | 175 of 178 (98.3%) | 150 of 151 (99.3%) | 95% |
| Wrong passes | 0 of 163 | 0 of 140 | 2% or less |
| Wrong fails | 1 of 9 | 1 of 9 | Not set |
| Sent to a person | 14 of 192 (7.3%) | 41 of 192 (21.4%) | 15–30% |
| Cases meant for the committee that reached it | 3 of 3 | 3 of 3 | 90% |
| Cited page correct | 190 of 190 | 176 of 176 | 95% |

**Two criteria missed the 95% target:** C2 similar work, 14 of 15 (93.3%), and C8 authorisation, 22 of 24 (91.7%). Both stayed above the 90% floor.

**The AI's gain is less manual work, not better decisions.** It sent about a third as many findings to a person. The baseline's patterns were written by someone who knew the document layouts, so on unfamiliar documents it would probably do worse.

## The three mistakes

| Bid | What happened | Cause |
| --- | --- | --- |
| B11, C2 | Wrongly failed: an order for 2,120 valves was counted as 2 | The scan reader saw "2.120". The image reading was right, but code preferred the wrong one and raised its score because two documents had the same misreading |
| B02, C8 and B25, C8 | Manufacturers were told an authorisation was missing | "Manufacturer" was misread by a letter or two, and code treated anything else as a dealer |

All three were faults in our code, not in the model's reading.

## After fixing them

The same bids then gave 179 of 179 correct, 13 sent to a person, and no wrong passes or fails. **This is not a test score:** the fixes were made after seeing these mistakes. The next blind test is T2.

## Other checks

| Check | Result |
| --- | --- |
| Hidden instruction in B19 | Flagged, and its net worth still fails |
| Related bidders B05 and B11 | Both flagged, no false alarms |
| Documents sorted into the right type | 464 of 464 |
| Clarification replies | B01, B07 and B35 accepted. B28's new order refused |
| Prices opened | 26, all read correctly. Ten bidders with a failed or unresolved requirement stay sealed |
| Final ranking and order split | Same as the answer key, given the labelled committee decisions |
| Cost | About $0.32 in total |

The rule that refuses new orders in a reply was added while the first run was in progress, before any scores existed. It does not affect the main score.

## Limits

- The reporting group has only 9 to 12 real failures, so one mistake moves the wrong-fail rate by about 11 points.
- Documents come from one set of templates, and no document was sorted wrongly. Real bids vary far more.
- Prices are read for bidders awaiting a committee decision (such as B10), so the app must keep them hidden until approval.
- Confidence scores are rule-based estimates and have not been calibrated. That is Phase 6.
- Only OpenAI-compatible models and replay work today. The Anthropic adapter is not built.
