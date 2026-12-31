# BidVaLens on one page

**The problem.** When a government office buys something, companies send in bids. Officers read hundreds of pages to see who meets the published rules, and they answer personally for every decision, sometimes years later. The work is slow, and a missed page can become a dispute.

**What the prototype does.** The AI reads each bid and points to the words it relied on. Ordinary code applies the rules. Officers decide anything missing or unclear, the committee chair approves, and only then do prices open. Every step is kept with its reason.

[Try the live demo](https://bidvalens-879321992143.asia-south1.run.app/). It takes a few minutes and needs no knowledge of tenders.

**What was measured.** First run on 24 invented bids the AI had not seen, with settings fixed beforehand:

| Measure | Result |
| --- | --- |
| Right when it decided | 175 of 178 (98.3%) |
| Bidders wrongly passed | 0 of 163 |
| Left to a person | 14 of 192 (7.3%) |
| Evidence on the right page | 190 of 190 |

Two of the eight rules missed the 95% target. A simple program without AI was as accurate when it decided, but left about three times as many checks to a person. **These bids are invented, so the results do not predict accuracy on real ones.**

**What it might save.** For the 36-bid sample, about 147 officer hours. This rests on assumed times, which anyone can change in the app.

**What a pilot must prove.** One department, eight weeks, with the tool running beside officers and not influencing the award. Go ahead only if officers confirm at least 95% accuracy, wrong passes stay at 2% or less, and time per bid falls by at least 40%. These limits are proposals.

**After that.** More tender types and Indian languages, a version that runs inside the buyer's own building, then the steps after ranking. Automatic awards are not planned.

*Concept prototype with invented data. Not a product, and not legal or procurement advice.*
