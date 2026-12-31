# Case study: an AI that helps officers judge bids

## The situation

Public buyers in India receive dozens of bids for one tender. Officers check each against published rules, using papers that are long, often scanned and sometimes in Hindi. They are accountable for each decision, so a tool that only gives an answer does not help. They need to see why.

## My role

I ran this as a technical product manager: the problem, the users, the requirements, the accuracy targets, the trade-offs and every decision at the end of each phase. I am new to procurement, so I worked from public manuals and kept a list of sources and open assumptions. I understand how the system works and can explain its design. An AI coding assistant wrote the code to my specifications, and I checked the results on screen and changed direction often. The [decision log](decisions.md) records each change and why.

## How I approached it

| Stage | What came out |
| --- | --- |
| Discovery and personas | Four users, and the question each must be able to answer |
| Requirements | Must-haves, and a list of what not to build |
| Evaluation plan | Targets set before the AI read a test bid |
| Invented bids | 36 bids with known answers and planted difficulties |
| Build in phases | A stop and a review after each one |
| Tests | Blind first run, outside documents, and a newcomer |

## Three decisions and what they cost

**1. The AI reads, and code decides.** Averages, dates, limits and rankings are ordinary code. The same facts always give the same answer, and an auditor can check the sum. *The cost:* each new kind of rule needs work, and all three mistakes in the blind run came from this code, not from the AI's reading.

**2. "Not sure" counts as a proper answer.** Unclear findings go to a person, and the share is always shown beside the accuracy. Otherwise a system could look accurate by passing on everything difficult. *The cost:* the officer still has work to do, and on real documents there was more of it.

**3. Publish the first score, not the best one.** After fixing the mistakes the same bids gave 179 of 179. I lead with 98.3%, because a test you have already seen is no longer a test. *The cost:* a less impressive headline.

## What was measured

On 24 unseen, invented bids, the AI was right in 175 of 178 checks it decided. It passed nobody wrongly and left 7.3% to a person. Two rules missed the 95% target. Two of the three mistakes were made when the system was very sure, and two came from poor scans.

On 30 real charity reports, used only to test reading, it decided 23, and 21 matched the published figure. It left 23% to a person. **Invented bids are easier than real ones.**

## What changed after people used it

- The first version explained every step, yet a newcomer still could not finish the demo. It asked for 52 decisions. Now visitors try two, and the rest are filled in and marked as samples.
- An early page calculated a yearly return on investment. It looked impressive beside real work but rested on guesses, so I replaced it with hours saved per tender.
- Uploaded tenders once looked different from the samples. Two designs for one job confused me, so they now share one.

## What I would test in a real pilot

1. Accuracy on a buyer's own past tenders, judged by two officers who do not see the AI's answers.
2. How long a check takes by hand. The savings depend on it more than on anything else.
3. Whether officers check the evidence or simply agree. If they always agree, the safeguard is not working.

## What I learned

- Measure early. The first real files broke things that our own never did.
- Explaining everything is not the same as making it easy. The newcomer had instructions on every screen and still got stuck.
- Leaving things out took more discipline than adding them.

*Every company, person and document in the samples is invented.*
