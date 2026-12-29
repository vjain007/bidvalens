# 14. Three more Indian evaluation steps (for review)

**Status: proposed. Nothing here is built until the owner approves it.** Stories are US-26 to US-31, decisions D37 to D45, and rule sources S1, S2, S2a, S5, S8 and S9 in `sources.md`.

## In plain words

| Step | What it is | How we build it |
| --- | --- | --- |
| **Opening checks** | A quick look at the basics before the real evaluation: was the tender fee paid, is the EMD in order, does the offer stay open long enough? | Two more criteria, C9 and C10, shown with the EMD in an "Opening checks" group |
| **QCBS** | Quality and Cost Based Selection. Quality earns marks, price earns marks, and the best combined score wins. Used when a cheap but weak supplier would cost more later | The tender's settings choose the method. People confirm or give the quality marks; code does all the sums |
| **Abnormally low price** | A price so low that the bidder may not be able to deliver | Code flags it. The committee asks for a written explanation and decides, with a reason |

## 1. How the winner is chosen

`method` is a setting in each tender's file in `data/config/`: `L1` (lowest evaluated price) or `QCBS`. T1 stays `L1`.

### The sums

1. **Technical marks (T):** out of 100, from the tender's published marking scheme.
2. **Minimum:** a bidder below the minimum does not go further, and its price stays sealed.
3. **Technical score:** T ÷ the highest T × 100.
4. **Price score:** lowest evaluated price ÷ this price × 100.
5. **Combined score:** technical score × technical weight + price score × price weight. The highest is ranked H-1. A tie goes to the higher technical score.

**Step 3 differs from the owner's request.** The request multiplies the marks themselves by the weight. The government's 2025 manuals first scale them, so that the best bid gets 100. This can change the winner. With weights of 70:30:

| Bidder | Marks | Price | Combined, scaled as in the manual | Combined, marks as they are |
| --- | --- | --- | --- | --- |
| A | 70 | 100 | 98.06 | **79.00** |
| B | 72 | 105 | **98.57** | 78.97 |

Proposal (D38): follow the manual by default, and keep `technical_score: scaled` or `as_marked` as a setting, because a tender may publish its own formula and the published one must be used.

### Limits the program checks

| Rule | Value | Source |
| --- | --- | --- |
| Highest technical weight, consultancy | 80% | S2a 4.2.2; S5 Rule 192 |
| Highest technical weight, non-consultancy services and works | 30% | S2 4.3.2 |
| Usual minimum marks | 70 to 80 of 100 | S2a 4.2.2 |

A tender outside these limits gets a warning on the setup screen. It is not blocked, because it may have special approval.

### Who gives the marks

| Kind | Example | Who |
| --- | --- | --- |
| Countable | Similar assignments completed, years of experience of key staff | The AI reads the facts, code applies the published scale, and a person confirms or changes it with a reason |
| Judgement | Quality of the method and work plan | Only the committee, using the tender's published rating slabs. The app shows what the bid says and suggests no mark |

### Preferences under QCBS

| Preference | Applies to a QCBS tender? | Basis |
| --- | --- | --- |
| Make in India (Class-I match) | **No** | Stated in S2 7.4.4 and S2a 1.10.2: the order covers bids judged on price alone |
| MSE price match (L1 + 15%) | **Left off: not settled** | The rule is written around L1, which QCBS does not use to pick the winner. No source read says either way |
| MSE exemption from tender fee and EMD | **Yes** | It does not depend on the method |

The comparative statement says this in words, so nobody thinks a step was forgotten.

## 2. Opening checks

| Check | Meets | Does not meet | Missing | Needs review |
| --- | --- | --- | --- | --- |
| **C9 Tender fee** | Receipt for at least the fee, paid by the due date; or a valid MSE certificate; or the tender asks no fee | Amount short, paid late, or an exemption claimed by someone not entitled | No receipt and no claim, or a claim with no certificate | Unclear or conflicting |
| **C10 Bid validity** | Stated validity reaches the tender's date | Shorter | The bid states none | Unclear or conflicting |

- Statuses, highlighting and routing work as for the other criteria.
- A failed check never rejects a bid. The app still shows the rest of the evaluation, and a person decides with a reason.
- T1 fee: ₹2,500, the manual's suggestion for a tender of ₹2 crore to ₹25 crore. T1 validity: 120 days, to 16 March 2027, as already published.
- **Clarification** `[ASSUMPTION]`: a missing receipt or certificate may be requested if it is dated before opening. A short validity may not be corrected.

The current manuals advise charging no fee for downloaded documents. The check stays because many buyers still charge one.

## 3. Abnormally low price

After prices open, code tests each qualified bid:

| Test | Flag when the price is | Status |
| --- | --- | --- |
| Against the estimate | **More than 30% below** the estimated cost | Official and mandatory since 9 November 2026 (S8) |
| Against the others | More than 20% below the average of the other qualified bids, when at least 5 bids qualified | `[ASSUMPTION]`. No Indian rule sets this. The World Bank uses averages too, but with a statistical formula (S9) |

1. A flag shows the sum behind it, and the app drafts a request for a written price analysis.
2. Until the committee decides, the ranking is marked "Provisional".
3. The committee accepts the price or rejects the bid, with a reason. The app never does either.
4. If a bid is rejected, the ranking is worked out again without it, at each bidder's own price.
5. The app does not suggest asking for an extra guarantee, because the manual advises against it.

The flag, sum, explanation and decision go into the comparative statement, the bidder's record and the audit log.

**Why this matters more under QCBS:** the lowest price sets everyone's price score, so one unrealistic price moves the whole ranking.

## 4. The second synthetic tender (T2)

**Energy audit and efficiency roadmap for refinery utilities**, a consultancy from the same fictional buyer. It replaces the maintenance contract planned earlier (D42).

| Item | Value `[ASSUMPTION]` unless sourced |
| --- | --- |
| Estimate | ₹2.40 crore |
| Method | QCBS, 70:30, minimum 70 marks |
| Marking scheme | Firm's experience 10, method and work plan 40, key staff 50 (within the ranges in S2a, Table 4) |
| Tender fee | None, as the manual advises |
| Bids | 8, none used for tuning, so T2 is a new blind test |

| Bidder | Marks | Price (₹ lakh) | Purpose |
| --- | --- | --- | --- |
| A | 84 | 235 | Ordinary |
| B | 78 | 198 | Ordinary, a small firm. Shows that no MSE match is applied |
| C | 80 | 155 | **35% below the estimate and 30% below the others' average: flagged** |
| D | 93 | 252 | Best quality, dearest |
| E | 76 | 209 | Ordinary |
| F | 71 | 216 | Just above the minimum |
| G | 66 | Sealed | Below the minimum |
| H | Not marked if rejected | Sealed | Its offer stays open 90 days; 120 were asked |

**The committee's decision on C changes the winner:**

| Rank | If C's price is accepted | If C is rejected |
| --- | --- | --- |
| H-1 | C, 90.22 | D, 93.57 |
| H-2 | D, 88.45 | B, 88.71 |
| H-3 | A, 83.01 | A, 88.50 |

**T1 changes:** every bid gets a fee receipt or an exemption claim. One bidder has no receipt and one offers a short validity. Both are ordinary bidders, so L1 and the preference shares stay as they are. The low bid is seeded in T2 only, because in T1 it would become L1 and replace the whole preference story.

## 5. Private test on a real Indian tender

The owner will supply a real hardware tender, its corrigendum and its technical evaluation summary. As with the US files, nothing from them enters this repository except scores and lessons without names.

| Step | Who or what | Stop for the owner? |
| --- | --- | --- |
| 1. Check that the summary matches the tender: item, dates and bid number. The bid numbers are known to differ | Code and a person | Only if they do not match |
| 2. Read the tender and corrigendum together. List each criterion as unchanged, changed, removed or added | AI, checked against the page | **Yes: cost first, then the list** |
| 3. Find the QCBS weights, minimum and marking scheme, or say they are not stated | AI and a person | With the list |
| 4. List contradictions, such as 240 days' validity in one place and 90 in another | AI and a person | With the list |
| 5. Make 6 invented bids: 2 that should pass and 4 that fail for the summary's kinds of reasons. Stored outside the repository | Generator | No |
| 6. Freeze the code and prompts, then read the bids | AI | **Yes: cost and limit** |
| 7. Mark against the summary and report the first score unchanged | Marking program | Report |

**What the upload version needs first:** a place for the corrigendum, "changed by corrigendum" on each criterion, the QCBS settings, and the combined ranking. Prices for this test are invented unless the owner supplies them.

**What the score will and will not mean**

- It is a fair test of reading a real Indian tender and corrigendum.
- It is a weaker test of reading bids, because we write them ourselves, knowing the reasons they should fail.
- The four failure reasons will be fixed before the AI runs. The summary is never sent to the AI.
- The government manuals allow QCBS for consultancy, and within limits for works and other services. We found no such provision for goods. A hardware tender using QCBS may rest on other instructions, so we will report what the tender itself says.

## 6. Quality measurement

- C9 and C10 get golden labels and are marked by the same program as C1 to C8.
- T1's quoted blind result (175 of 178) covers C1 to C8 only and stays as it is. C9 and C10 are reported separately.
- T2 is run once with frozen settings, and that first score is reported.
- The quality **screen** is Phase 6. Until then the scores appear in `13-accuracy-report.md`.

## 7. Tests planned

| Area | Test |
| --- | --- |
| QCBS | The manual's two worked examples give the same ranking. Its printed scores differ slightly because it rounds in the middle; one test rounds the same way and must match it |
| QCBS | Minimum marks, ties, both scoring settings, weights that do not add up to 100, weights above the official limit |
| Python and TypeScript | Both give the same answers from one shared example file, as for L1 |
| Sealed prices | A bidder below the minimum is neither shown nor loaded |
| Opening checks | Each row of the table above, plus the trader and the medium-sized firm that wrongly claim exemption |
| Low price | Exactly 30% below is not flagged and just over is; fewer than 5 bids turns the average test off; rejection recalculates |
| Existing | T1's L1, shares and results for C1 to C8 do not change |

## 8. Cost

| Paid run | Estimate | Proposed limit |
| --- | --- | --- |
| T1: read the fee and validity documents, 36 bids | About $0.10 | $0.25 |
| T2: read 8 bids | About $0.15 | $0.30 |
| Real tender | Unknown until the files arrive | Set then |

These are estimates from T1's measured $0.008 per bid, before the new documents exist. Each run still needs its own approval.

## 9. Not included

Finance vetting, competent authority approval, negotiation, Letter of Award and performance security. They are in the roadmap.

## 10. Questions for the owner

1. **Technical score:** scale it as the manual does (recommended), or use the marks as they are?
2. **Low bid:** seed it in T2 only (recommended), or in T1 as well?
3. **Average test:** is 20% below the average of the others, with at least 5 qualified bids, a sensible starting point?
