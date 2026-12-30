# Primer: the domain and the technology in plain words

For anyone new to government tenders, to AI products, or to both. Rules here are simplified; `sources.md` has the exact ones.

## The story

A government-owned refinery needs 2,400 valves. It cannot simply pick a supplier, because it is spending public money. It publishes a **tender**, a public invitation to bid, with the rules for choosing a winner. Companies reply with **bids**. A committee checks each bid against the published rules, then the cheapest company that passes wins, with some help for small and local makers.

Checking is the slow part. Dozens of bids arrive, each with a pile of certificates, accounts and past orders, many of them scanned. BidVaLens reads them, shows what it found and where, and leaves every decision to the officer.

## Words from procurement

| Term | Plain meaning | Why it matters here |
| --- | --- | --- |
| **PSU** | Public sector undertaking: a company owned by the government | Our fictional buyer |
| **Tender** | Public invitation to bid | One tender is one project in the app |
| **BEC** | Bid Evaluation Criteria: the published pass or fail rules | The columns of the evaluation matrix |
| **Two-bid system** | Each bidder sends a technical bid and a separate, sealed price bid | Prices open only for bidders who pass the technical check |
| **Corrigendum** | An official change to a published tender | The rules in force may differ from the first version |
| **EMD** | Earnest Money Deposit: a refundable sum showing the bidder is serious | One of the checks (C5) |
| **Bank guarantee** | A bank's promise to pay if the bidder backs out | The usual form of EMD; has an amount and an expiry date |
| **Net worth** | What a company owns minus what it owes | Must be positive (C3) |
| **Integrity Pact** | A signed promise by both sides not to pay or take bribes | An unsigned one means rejection under the 2024 manual (C6) |
| **Debarred** | Banned from government tenders for a period | Bidders declare they are not (C7) |
| **Clarification** | A written question to a bidder about a gap | May fetch a document that already existed; may not improve the bid |
| **L1, L2, L3** | Lowest, second-lowest, third-lowest price among bidders who passed | L1 normally wins |
| **QCBS** | Quality and Cost Based Selection: quality and price both earn marks, and the best total wins | Used in the energy audit tender |
| **H-1** | The bidder with the highest combined score under QCBS | The QCBS version of L1 |
| **Bid validity** | How long the bidder promises to keep its offer open | Too short, and the price could lapse before the decision |
| **Abnormally low bid** | A price so low that the bidder may not be able to deliver | More than 30% below the estimate must be examined |
| **MSE** | Micro or small enterprise. Medium ones do not count | Exempt from EMD, and may match L1's price for part of the order |
| **Udyam** | The government's registration for such enterprises | The proof of MSE status |
| **Local content** | The share of an item's value added in India | 50% or more is Class-I, 20% to below 50% is Class-II |
| **Purchase preference** | The right to match L1's price and receive part of the order | Applied in a fixed order after ranking |
| **Lakh, crore** | 1 lakh = 1,00,000. 1 crore = 100 lakh = 1,00,00,000 | Documents mix them, so the code converts everything to rupees |
| **FY 2025-26** | Financial year, 1 April 2025 to 31 March 2026 | Turnover is averaged over three of them |
| **RTI, CAG, vigilance** | Public information requests, the national auditor, anti-corruption review | Why each decision needs a record years later |

## Words from the technology

| Term | Plain meaning | Where we use it |
| --- | --- | --- |
| **OCR** | Software that turns a picture of a page into text | Reading scanned bids, including Hindi |
| **Bounding box** | The rectangle around a word on a page | Highlighting the evidence for the officer |
| **LLM, or model** | AI that reads and writes language | Finding values in messy documents |
| **Extraction** | Pulling specific facts from text, such as "turnover: ₹6.2 crore" | The model's main job |
| **Rules engine** | Ordinary code that compares facts with limits | Every calculation and pass or fail check |
| **Hallucination** | A model stating something that is not in the document | Prevented by requiring every value to point at real text on a page |
| **Prompt injection** | Hidden text that tries to give the AI orders | We plant one in a test bid; the system must flag it and not obey |
| **Confidence** | How sure the system is about a finding | Low confidence goes to a person |
| **Golden labels** | The answer key, written when we create the fake bids | Marking the system's work. The system never sees it |
| **Baseline** | A simple version without AI | Shows whether the AI is worth its cost |
| **Pipeline** | A chain of steps, each feeding the next | Our Python half |
| **Replay mode** | Showing saved results from a real earlier run | Lets the demo work offline with no keys |
| **Regression test** | An automatic check that something that worked still works | Stops accuracy slipping unnoticed |

## One finding, from paper to decision

Criterion C1 asks for average turnover of at least ₹4.80 crore.

1. **Read (OCR).** The scanned certificate becomes text, and each word keeps its position.
2. **Sort.** The system recognises the page as a chartered accountant's certificate.
3. **Extract (model).** It finds ₹4.60 crore, ₹4.70 crore and ₹4.81 crore, each with its page and position.
4. **Calculate (code).** (4.60 + 4.70 + 4.81) ÷ 3 = ₹4.703 crore.
5. **Compare (code).** ₹4.703 crore is below ₹4.80 crore, so the result is "Does not meet".
6. **Score confidence.** A clear scan and matching accounts mean high confidence.
7. **Decide (person).** The officer sees the highlighted figures and the sum, then agrees or overrides with a reason.

A model might have rounded 4.703 up to "about 4.8" and passed the bidder. That is why step 4 is code.
