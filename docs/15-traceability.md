# 15. Which test covers which story

Made by `python tools/traceability.py` from the story numbers in test titles. Do not edit by hand.

| Story | What it lets someone do | Priority | Tests |
| --- | --- | --- | --- |
| US-01 | See all tenders and their progress | Must | [newcomer.spec.ts](../app/tests/e2e/newcomer.spec.ts) |
| US-02 | Confirm the evaluation criteria | Must | [flow.spec.ts](../app/tests/e2e/flow.spec.ts), [logic.test.ts](../app/tests/unit/logic.test.ts) |
| US-03 | See bid processing status | Must | [flow.spec.ts](../app/tests/e2e/flow.spec.ts) |
| US-04 | Be warned of suspicious text and related bidders | Must | [flow.spec.ts](../app/tests/e2e/flow.spec.ts) |
| US-05 | See the evaluation matrix | Must | [flow.spec.ts](../app/tests/e2e/flow.spec.ts) |
| US-06 | See the evidence for a finding | Must | [flow.spec.ts](../app/tests/e2e/flow.spec.ts) |
| US-07 | Accept or override with a reason | Must | [flow.spec.ts](../app/tests/e2e/flow.spec.ts), [logic.test.ts](../app/tests/unit/logic.test.ts) |
| US-08 | Have uncertain findings routed to me | Must | [newcomer.spec.ts](../app/tests/e2e/newcomer.spec.ts) |
| US-09 | Draft a clarification request | Must | [flow.spec.ts](../app/tests/e2e/flow.spec.ts) |
| US-10 | Track clarification deadlines | Should | [flow.spec.ts](../app/tests/e2e/flow.spec.ts) |
| US-11 | Re-evaluate after a reply | Must | [flow.spec.ts](../app/tests/e2e/flow.spec.ts), [logic.test.ts](../app/tests/unit/logic.test.ts) |
| US-12 | Approve the technical report | Must | [flow.spec.ts](../app/tests/e2e/flow.spec.ts), [logic.test.ts](../app/tests/unit/logic.test.ts) |
| US-13 | Open prices for qualified bidders only | Must | [flow.spec.ts](../app/tests/e2e/flow.spec.ts), [logic.test.ts](../app/tests/unit/logic.test.ts) |
| US-14 | Rank bids and apply preferences | Must | [flow.spec.ts](../app/tests/e2e/flow.spec.ts), [ranking.test.ts](../app/tests/unit/ranking.test.ts) |
| US-15 | Export the comparative statement | Must | [flow.spec.ts](../app/tests/e2e/flow.spec.ts), [ranking.test.ts](../app/tests/unit/ranking.test.ts) |
| US-16 | Export a bidder's defensibility record | Must | [flow.spec.ts](../app/tests/e2e/flow.spec.ts) |
| US-17 | Read the audit log | Must | [flow.spec.ts](../app/tests/e2e/flow.spec.ts) |
| US-18 | See measured model quality | Should | [accuracy.spec.ts](../app/tests/e2e/accuracy.spec.ts) |
| US-19 | See the savings on each tender | Must | [benefits.spec.ts](../app/tests/e2e/benefits.spec.ts), [upload.spec.ts](../app/tests/e2e/upload.spec.ts), [savings.test.ts](../app/tests/unit/savings.test.ts) |
| US-20 | Reset the demo | Must | [flow.spec.ts](../app/tests/e2e/flow.spec.ts) |
| US-21 | Upload a tender and its bids | Local only | [upload.spec.ts](../app/tests/e2e/upload.spec.ts) |
| US-22 | Confirm criteria the AI suggests for any tender | Local only | [upload.spec.ts](../app/tests/e2e/upload.spec.ts) |
| US-23 | See each bidder's answer with its page | Local only | [upload.spec.ts](../app/tests/e2e/upload.spec.ts) |
| US-24 | Give points, recommend who qualifies, and get the chair's approval | Local only | [upload.spec.ts](../app/tests/e2e/upload.spec.ts) |
| US-25 | Keep private and price files closed | Local only | [upload.spec.ts](../app/tests/e2e/upload.spec.ts) |
| US-26 | See and confirm how the winner is chosen | Must | [energy.spec.ts](../app/tests/e2e/energy.spec.ts) |
| US-27 | Give quality marks | Must | [energy.spec.ts](../app/tests/e2e/energy.spec.ts), [qcbs.test.ts](../app/tests/unit/qcbs.test.ts) |
| US-28 | Rank by combined score | Must | [energy.spec.ts](../app/tests/e2e/energy.spec.ts), [qcbs.test.ts](../app/tests/unit/qcbs.test.ts) |
| US-29 | Check the tender fee and bid validity first | Must | [energy.spec.ts](../app/tests/e2e/energy.spec.ts) |
| US-30 | Decide on an abnormally low price | Must | [energy.spec.ts](../app/tests/e2e/energy.spec.ts), [qcbs.test.ts](../app/tests/unit/qcbs.test.ts) |
| US-31 | Test a real Indian QCBS tender privately | Parked | None |
| US-32 | Be guided on every screen | Must | [energy.spec.ts](../app/tests/e2e/energy.spec.ts), [qcbs.test.ts](../app/tests/unit/qcbs.test.ts) |
| US-33 | Sign in and see only what my role allows | Must | [access.spec.ts](../app/tests/e2e/access.spec.ts), [logic.test.ts](../app/tests/unit/logic.test.ts) |
| US-34 | Reject a bid for a security breach | Must | [access.spec.ts](../app/tests/e2e/access.spec.ts), [logic.test.ts](../app/tests/unit/logic.test.ts) |
| US-35 | See where each price preference comes from | Must | [flow.spec.ts](../app/tests/e2e/flow.spec.ts) |
| US-36 | Add my own tender from the main screen | Must | [upload.spec.ts](../app/tests/e2e/upload.spec.ts) |
| US-37 | Email a clarification for real and see the reply | Should | [mail.spec.ts](../app/tests/e2e/mail.spec.ts) |
| US-38 | Choose which AI reads my tender | Local only | [upload.spec.ts](../app/tests/e2e/upload.spec.ts) |
| US-39 | Finish the sample without knowing tenders | Must | [accuracy.spec.ts](../app/tests/e2e/accuracy.spec.ts), [newcomer.spec.ts](../app/tests/e2e/newcomer.spec.ts) |
| US-40 | See how the product was made | Should | [accuracy.spec.ts](../app/tests/e2e/accuracy.spec.ts) |
| US-41 | Upload a small tender online | Should | [online.spec.ts](../app/tests/e2e/online.spec.ts), [test_online.py](../pipeline/tests/test_online.py) |
| US-42 | Settle prices and name the winner of an uploaded tender | Should | [upload.spec.ts](../app/tests/e2e/upload.spec.ts) |
