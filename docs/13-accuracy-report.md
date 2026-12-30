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

## Outside test: 30 real reports

Our bids are ones we designed, so we also tried real documents: 30 annual reports from UK charities, picked at random from the public Kleister Charity dataset. The task was to find total income for the year, much like C1's turnover. The AI model, page reading and evidence check were the same; the instruction and number format were specific to this test. No tender rules were involved.

| First run | Result |
| --- | --- |
| Decided | 23 of 30 |
| Decided and equal to the dataset's answer | 21 of 23 |
| Decided and equal to the figure printed in the report | 23 of 23 |
| Sent to a person | 7 of 30 (23%) |
| Text reading alone, equal to the dataset | 24 of 30 |
| Image reading alone, equal to the dataset | 27 of 30 |

In the two differences, the report prints the AI's figure as "Total income" and the dataset's figure does not appear on those pages. The other 21 were compared with the dataset only.

**What it taught us**

- Real files broke things ours did not. One had text placed outside the visible page and stopped the first attempt before any AI call. This is fixed.
- The AI sometimes cites the page number printed on the page, not its place in the file, so a correct figure looked unsupported. The engine now also looks on other pages, and accepts the figure only if exactly one has it. This did not change the score: in two of the reports sent to a person, the figure is on several pages, so the engine still asks. We kept the strict rule instead of loosening it to fit these 30.
- More goes to a person on real documents: 23%, against 7% on our bids.

**Limits:** 30 reports, one fact, British and in English. The dataset states no licence, so the reports stay outside this repository and only scores are recorded. Cost: $0.07.

## Limits

- The reporting group has only 9 to 12 real failures, so one mistake moves the wrong-fail rate by about 11 points.
- Documents come from one set of templates, and no document was sorted wrongly. Real bids vary far more.
- Prices are read for bidders awaiting a committee decision (such as B10), so the app must keep them hidden until approval.
- Confidence scores come from rules, not from a fitted model. In the first run, findings scored "very sure" were right in 163 of 165 cases, "fairly sure" in 12 of 13, and best guesses on unsure findings in 8 of 11. Two of the three mistakes were "very sure", so the score is too trusting on poor scans.
- Only OpenAI-compatible models and replay work today. The Anthropic adapter is not built.

## Energy audit tender (T2), 30 December 2026

One AI run with frozen code and prompts, on 6 bids it had not seen. First score, unchanged.

| | AI | Simple reader |
| --- | --- | --- |
| Checks correct | 24 of 24 | 24 of 24 |
| Evidence on the right page | 23 of 23 | 23 of 23 |
| Prices read correctly | 4 of 4 | 4 of 4 |
| Cost | $0.016 | None |

**How much this shows: little.** There are only 6 bids and 4 simple checks, only two of the 24 findings are gaps, and we wrote both the documents and the rules. One hard scan was also moved to another document after the simple reader missed it, before the AI ran. T1 stays the main test.
