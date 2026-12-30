# 9. Risks and responsible AI

L = likelihood, I = impact (High, Medium, Low).

| # | Risk | L | I | Mitigation | Evidence it works |
| --- | --- | --- | --- | --- | --- |
| R1 | Evidence is invented | M | H | Every value must match text on the page or is discarded | Evidence accuracy |
| R2 | A good bidder is wrongly rejected | M | H | Only a person can reject, with a reason; doubtful cases go to review | False-fail rate; US-07 tests |
| R3 | A weak bidder wrongly passes | M | H | False-pass limit; calculations in code | False-pass rate |
| R4 | Hidden instructions in a bid | M | H | Text is data; the model has no power to act; hidden text is flagged | Injection test at 100% |
| R5 | Scan errors change a number | H | H | Scan-quality score, two passes, cross-check between documents | Results by edge case |
| R6 | Officers accept without looking | H | H | Evidence shown beside the decision; no "accept all" | Time per finding and override rate in a pilot |
| R7 | Bid data leaves India or the buyer's control | M | H | Open model option; on-premises design | Architecture; not proven in the demo |
| R8 | A decision cannot be explained later | L | H | Record per bidder, log, versioned rules | US-16 and US-17 tests |
| R9 | A rule is wrong or out of date | M | H | Rules are settings with sources; an expert confirms them | `sources.md`; confirmation in US-02 |
| R10 | Hindi or small-firm bids are handled worse | M | H | Report quality by language and scan type | Edge-case results |
| R11 | "Related bidders" is read as guilt | M | M | Neutral wording; no effect on status | US-04 tests |
| R12 | Viewers take synthetic results as real | M | M | Labels on every page; limits stated | Footer and quality page |

## Principles

1. **People decide.** The system recommends and never rejects.
2. **Evidence first.** No evidence, no finding.
3. **Exact things belong in code.**
4. **Uncertainty is shown,** never hidden behind a guess.
5. **Data stays where the buyer requires.** For Indian public buyers, plan for India.
6. **Errors are published,** including ours.
