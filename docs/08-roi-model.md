# 8. Benefits and ROI model

## Part 1: savings on each tender (shown in the app)

The sign-off screen and the printed report show the estimate for one tender. The **Time saved** page behind them shows officer hours saved on each tender, then their worth in rupees, **without the cost of the software**. A *check* is one rule applied to one bid. The number of checks, and how many the AI found clear, come from the tender itself. The other inputs are illustrative assumptions `[ASSUMPTION]`.

| Input | Starting value |
| --- | ---: |
| Minutes for one check by hand | 15 |
| Minutes to confirm a clear result | 2 |
| Hours to set up a tender | 6 |
| Officers who check every bid | 3 |
| Cost of one officer's hour | ₹1,200 |

| Output | Formula |
| --- | --- |
| Hours by hand | checks × minutes by hand ÷ 60 × officers |
| Hours with BidVaLens | (clear × minutes to confirm + other checks × minutes by hand) ÷ 60 × officers + setup |
| Saved | (hours by hand − hours with BidVaLens) × cost of an hour |

**Example (valves):** 288 checks, 236 clear. By hand 216 hours; with BidVaLens 68.6 hours; saved ₹1,76,880.

- A check that is not clear is assumed to take as long as by hand.
- A tender with few clear results can come out negative, because setup takes time. The page shows this.
- Quality marks, letters and meetings are left out on both sides.

## Part 2: yearly business case (not in the app)

This is for the pilot plan and pricing.

Every input is an **illustrative assumption**. Prices are placeholders and belong to no company.

## Presets

| Input | Large refinery PSU | State department | Conservative |
| --- | ---: | ---: | ---: |
| Tenders per year | 120 | 40 | 60 |
| Bids per tender | 30 | 12 | 20 |
| Manual hours per bid, per reviewer | 3 | 2 | 2 |
| Reviewers per bid | 3 | 2 | 2 |
| Cost per officer hour (₹) | 1,200 | 800 | 1,000 |
| Assisted minutes per bid, per reviewer | 35 | 30 | 45 |
| Setup hours per tender | 6 | 5 | 10 |
| Days to comparative statement, manual → assisted | 45 → 18 | 35 → 16 | 40 → 25 |
| Share of bids fully checked today | 60% | 70% | 80% |
| Cost of delay per tender-day (₹) | 0 | 0 | 0 |
| Price per tender (₹) | 40,000 | 40,000 | 40,000 |
| Annual minimum (₹) | 15,00,000 | 15,00,000 | 15,00,000 |

## Formulas

| Output | Formula |
| --- | --- |
| Manual hours per tender | bids × manual hours × reviewers |
| Assisted hours per tender | bids × (assisted minutes ÷ 60) × reviewers + setup hours |
| Officer cost saved | (manual − assisted hours) × cost per hour × tenders |
| Delay benefit | days saved × cost of delay × tenders |
| Annual benefit | officer cost saved + delay benefit |
| Platform cost | the larger of price × tenders and the annual minimum |
| ROI | (annual benefit − platform cost) ÷ platform cost |
| Payback in months | 12 × platform cost ÷ annual benefit. Show "Not reached" if benefit is zero or less |
| Officer-days released | (manual − assisted hours) × tenders ÷ 8 |

## Expected results

| Output | Large refinery PSU | State department | Conservative |
| --- | ---: | ---: | ---: |
| Manual hours per tender | 270 | 48 | 80 |
| Assisted hours per tender | 58.5 | 17 | 40 |
| Annual benefit (₹) | 3,04,56,000 | 9,92,000 | 24,00,000 |
| Platform cost (₹) | 48,00,000 | 16,00,000 | 24,00,000 |
| Net benefit (₹) | 2,56,56,000 | −6,08,000 | 0 |
| ROI | 535% | −38% | 0% |
| Payback (months) | 1.9 | 19.4 | 12.0 |
| Officer-days released | 3,172.5 | 155 | 300 |

**What this says.** On officer time alone, the case is strong at high volume, breaks even in the conservative case and is negative for a small department. We show that openly. Smaller buyers would need a lower price or a benefit beyond time.

## Sensitivity

Each input moves ±30% while the others stay fixed. For the large PSU, manual hours per bid matters most (net benefit moves by ₹2.33 crore end to end), then reviewers and bids per tender (₹1.88 crore each), then cost per hour (₹1.83 crore). Price moves it by ₹0.29 crore. **A pilot should therefore measure manual hours first.** At 30% fewer hours, that preset is still positive.

## Cautions

- Released hours are capacity, not cash, unless spending falls.
- Cost of delay starts at zero because it is easy to overstate.
- Coverage (today's share compared with 100%) is shown beside ROI and not given a rupee value.
- Days saved assume the bidder's reply time does not change.
