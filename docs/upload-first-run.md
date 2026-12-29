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
