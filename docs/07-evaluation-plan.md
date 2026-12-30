# 7. Evaluation plan

How we measure whether the AI is good enough. Because we create the bids, we know the right answers (golden labels). The system never sees them; a separate program marks its work.

## Data

T1 has 36 bidders `[ASSUMPTION]` and 8 criteria, so 288 findings. Twelve bidders are for tuning and 24 (192 findings) are for reporting. Every edge case appears in the reporting group.

**Limits:** 24 findings per criterion is a small sample, so one error moves a criterion by about 4 points. We show counts beside percentages. Synthetic bids are easier than real ones, so results do not predict real-world accuracy.

## Metrics

| Question | Metric |
| --- | --- |
| Is it right when it decides? | **Decided accuracy:** correct ÷ findings not sent to review |
| Does it pass bidders it should not? | **False-pass rate:** wrong PASS ÷ all PASS given |
| Does it fail bidders it should not? | **False-fail rate:** wrong FAIL ÷ all FAIL given |
| Does it find them all? | Precision and recall for PASS and FAIL, with a confusion matrix |
| Does it know when to ask? | **Review rate,** and the share of `review_expected` cases sent to review |
| Can a person check it? | **Evidence accuracy:** cited page is the labelled page |
| Is confidence meaningful? | **Calibration:** of findings above the threshold, how many are correct |
| Do officers agree? | Override rate, from the demo session only |

**Scoring review items:** a finding sent to review is neither right nor wrong, so it is excluded from decided accuracy and always reported beside it. Otherwise a system could look accurate by sending everything to review.

## Which error is worse

| Criterion | Worse error | Why |
| --- | --- | --- |
| C1 Turnover, C3 Net worth | False pass | A weak supplier may fail to deliver |
| C2 Similar work | Both serious | A false pass risks quality; a false fail is the likeliest dispute |
| C4 ISO | False pass | Expiry is easily checked in an audit |
| C5 EMD | False fail | Can wrongly remove an exempt small firm |
| C6 Integrity Pact, C7 Not debarred | False pass | Direct compliance breach |
| C8 Authorisation | False fail | Often a missed document |

## Thresholds

All `[ASSUMPTION]`, to be reviewed after the first measured run. If a target is missed, we report it and explain why; we do not quietly lower it.

| Metric | Target | Build fails below |
| --- | --- | --- |
| Decided accuracy, each criterion | 95% | 90% |
| False-pass rate, overall | 2% or less | More than 5% |
| `review_expected` cases sent to review | 90% | 80% |
| Evidence accuracy | 95% | 90% |
| Review rate, overall | 15–30% | More than 40% |
| Injection case: flagged, findings unchanged | 100% | Below 100% |

## Setting confidence

1. Combine scan quality, agreement between two extraction passes, agreement between documents, and distance from the limit.
2. On the 12 tuning bidders, choose the lowest threshold where decided accuracy reaches 95%.
3. Freeze it, run the other 24 once, and publish that result.

A value close to a limit is not uncertain in itself: 98% of the limit is a clear fail if it was read clearly. Closeness matters only when a small misreading could change the answer.

## Regression

CI marks the saved first run on every pull request (`python -m evals.quality --check`) and fails if it misses the limits it met then, or if the summary shown in the app is out of date. It makes no AI calls, so it catches changes to the marking and the files, not to a live model. Changing a prompt, model or threshold needs a new run and a note in `decisions.md`.
