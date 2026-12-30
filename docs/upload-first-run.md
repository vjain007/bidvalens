# First run on a real tender

29 December 2026. A public news-service tender with two bids, run once through the upload version. The prompts were committed before the run (D33) and nothing was edited. Marked by Claude against the buyer's published evaluation and by reading the bid pages.

| Measure | Result |
|---|---|
| Weaknesses the buyer listed that were found | 8 of 8 |
| Gaps flagged | 24 |
| Of these, results that contain a weakness the buyer listed | 7 |
| Of these, not listed by the buyer | 17 |
| Results sent to a person as "Check" | 10 of 138 |
| Criteria suggested | 69 (3 repeat others) |
| Tender questions found missing from the criteria | 2 |
| Cost | $0.073 |
| Time spent by the AI | 47 seconds |

One flagged result held two of the listed weaknesses, so 8 weaknesses sit in 7 results.

## The 17 flags the buyer did not list

| Reason | Count |
|---|---|
| The bidder ticked "agree with no exception", and the AI still asked for more | 6 |
| Wrong: not applicable, or the information was given | 3 |
| Blank in the public copy, probably removed as confidential | 2 |
| True, but minor or no fault | 6 |

## What went wrong

- **Missing criteria.** The insurance question and the transition question were not suggested. One bidder answered "No" to the insurance terms, refused the required cyber cover and offered a fifth of it, with other prices if the buyer insisted. Nothing in the results shows this. The buyer did not list it either.
- **Ticked boxes.** The prompt asks for every part to be answered and does not say how much a ticked agreement counts.
- **"Check" results.** All 10 came from quotes that joined a question to its answer or reworded the text. The answers read correctly on the page.

## Limits of this score

- Two bids and 8 weaknesses are too few to give an accuracy rate.
- The other 104 "Answered" results were not all read against the bids.
- The developer had seen the buyer's evaluation before the prompts were written.

# Second round: three fixes, two tenders

29 December 2026. The fixes (D34, D35) used only the news-service results and were committed before this round. The energy tender has 7 bids; the buyer listed 49 weaknesses in the 6 it scored. Its "before" run used the original prompts. Criteria were accepted unedited in every run.

| Measure | News before | News after | Energy before | Energy after |
|---|---|---|---|---|
| Listed weaknesses found, for the same reason | 8 of 8 | 8 of 8 | **24 of 49** | **20 of 49** |
| Question flagged, but for another reason | 0 | 0 | 7 | 4 |
| Not flagged | 0 | 0 | 18 | 25 |
| Gaps flagged that the buyer did not list | 17 | 13 | not counted | not counted |
| Results sent to a person as "Check" | 10 | 3 | 37 | 33 |
| Cost | $0.073 | $0.071 | $0.464 | $0.454 |

"Check" counts for energy leave out the bidder the buyer did not score.

- **Better:** the insurance question was added in both tenders, and the insurance refusal in the news tender is now a Gap. Fewer quotes are rejected.
- **Worse:** energy fell from 24 to 20. The likely cause is the ticked-agreement rule: four experience questions for the weakest bidder and one for another changed from Gap to Answered. The rule suits terms to agree to, not questions that ask for experience.
- **Still missing:** tasks 1.1.2, 1.1.8, 1.2.2 and 1.2.4 had no criterion. The program does not recognise headings that end in a full stop or read as sentences.
- **"No" counted as answered:** a bidder who says it has no experience gets Answered, so a clear shortfall is not flagged.
- **Judgements of quality:** many of the missed weaknesses are opinions, such as "not sufficiently described". The program leaves those to people (D31).

Limits: Claude marked these by reading each result against the buyer's report, and which reasons count as the same is a judgement. One run each, and answers vary between runs, so small differences may be chance. The energy results have now been seen, so later scores on this tender will be practice scores.
