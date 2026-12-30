# 14. The energy audit tender: one guided journey

**Status: approved in outline by the owner on 30 December 2026 and being built.** Stories US-26 to US-30 and US-32. Rule sources are in `sources.md`.

## In plain words

The refinery wants experts to find out where it wastes energy. Advice varies in quality, so the lowest price is not a fair way to choose. This tender uses **QCBS** (Quality and Cost Based Selection): quality and price both earn marks, and the best total wins.

The valve tender (T1) stays as it is. A button at the top of every screen switches between the two.

## The journey

| Step | What the user does | What it shows |
| --- | --- | --- |
| 1. Confirm the rules | Reads "70% quality, 30% price, minimum 70 marks" and confirms | The tender sets the method |
| 2. Check the bids | Asks one bidder for a missing fee receipt. Decides on another whose offer ends too early | AI finds the problem, a person decides |
| 3. Give quality marks | Reviews the committee's sample marks. One bidder is below 70 | People judge quality |
| 4. Approve the report | The chair locks the technical result | Prices cannot influence quality |
| 5. Open prices | Sees each combined score worked out | Code does the sums |
| 6. Decide on the low price | The leading bid is 35% below the estimate. Asks why, reads the answer, accepts or rejects | **The decision changes the winner** |
| 7. Download the record | Opens the comparative statement and the log | Each step can be defended later |

## Guidance on every screen (US-32)

Each screen shows the steps, where the user is, **what to do now** with a button that goes there, and what the screen is for in plain words. New terms are explained on the screen that uses them. The guidance is worked out from the state of the tender, so it is never out of step. Both tenders use it.

## The bids

| Bidder | Marks | Price (₹ lakh) | Purpose |
| --- | --- | --- | --- |
| A | 84 | 235 | No fee receipt; supplies it when asked |
| B | 78 | 198 | Small firm, exempt from the fee. Gets no price match |
| C | 80 | 155 | 35% below the estimate of ₹240 lakh |
| D | 93 | 252 | Best quality, dearest |
| E | 66 | Sealed | Below the minimum marks |
| F | None | Sealed | Offer stays open 90 days; 120 were asked |

| Rank | If C's price is accepted | If C is rejected |
| --- | --- | --- |
| H-1 | C, 90.22 | D, 93.57 |
| H-2 | D, 88.45 | B, 88.71 |
| H-3 | A, 83.01 | A, 88.50 |
| H-4 | B, 82.19 | |

## The sums

1. Technical score = marks ÷ highest marks × 100
2. Price score = lowest price ÷ this price × 100
3. Combined = technical score × 70% + price score × 30%. A tie goes to the higher technical score.

## The checks

| Check | Meets | Does not meet | Missing |
| --- | --- | --- | --- |
| Tender fee, ₹2,500 | Receipt for the amount, by the due date; or a micro or small firm's certificate | Too little, too late, or a trader's or larger firm's claim | No receipt and no certificate. May be asked for |
| Bid validity, 120 days | Open to the required date or later | Ends sooner. Cannot be corrected | No date stated |
| Average turnover | ₹1.20 crore over three years | Lower | A year is missing |
| Declaration of not being debarred | Signed | Unsigned | Not found |

A failed check never rejects a bid. A person decides, with a reason.

## The low price

- Flag: more than 30% below the estimate, the official rule since 9 November 2026.
- The app drafts the request for an explanation. The committee reads the answer and decides with a reason. The app never rejects a price.
- The ranking says "Provisional" until then. The chair can change the decision, and both stay in the log.

## Left out to keep it simple

| Item | Why |
| --- | --- |
| New checks in the valve tender | Its bids and its blind test score stay unchanged |
| AI suggestions for quality marks | The committee enters them |
| Comparing a low price with the other bids | No Indian rule sets a limit |
| Other QCBS formulas | The official manual's formula is used |
| EMD | Not normally asked for in consultancy, and T1 shows it |
| Private test on a real Indian tender | Parked by the owner |
| Finance vetting, authority approval, negotiation, Letter of Award, performance security | Later steps, in the roadmap |

## Preferences

- **Make in India** price matching does not apply to QCBS. The 2025 manuals say so.
- **MSE** price matching: no source found settles it, so it is left off and the screen says so. The fee exemption does apply.
