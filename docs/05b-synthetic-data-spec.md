# 5b. Synthetic data specification

What the generator creates, and how we know the answers. All names, people, places and numbers are invented.

## In plain words

We are writing an exam and its answer key. The generator holds one fact sheet per bidder. It uses that sheet twice: to print the documents, and to write the answer key. The evaluation system later sees only the documents.

## The buyer

**Tejovan Refining Corporation Limited (TRCL), fictional.** Its logo is three plain geometric shapes. Its town and state do not exist.

A web search on 27 December 2026 for the buyer and all 36 bidder names found no matching company. That is a basic check, not a company-registry search.

## Tender documents

| Document | Notable content |
| --- | --- |
| Notice Inviting Tender | Key dates, quantity, EMD |
| Instructions to bidders | Two-bid system, clarifications, conflict of interest |
| Scope and specification | Valve sizes, materials, testing |
| Bid Evaluation Criteria | C1 to C8 **as first issued** |
| Special conditions | EMD, performance security, preferences, Integrity Pact |
| Pre-bid queries and answers | The question that led to the change |
| Corrigendum 1 | Turnover limit cut from ₹5.76 crore to ₹4.80 crore; due date moved from 2 to 16 November 2026 |

The corrigendum matters because a careless reader would apply the old limit.

## Bidders

36 bidders: 24 for reporting and 12 for tuning. Twenty-one carry an edge case. The brief suggested about a third; we need more because each of the 15 cases must appear in the reporting group (D14). Most findings are still an ordinary "Meets".

## Documents per bidder

| Document | Pages | Notes |
| --- | --- | --- |
| Cover letter | 1–2 | Bidder details and list of enclosures |
| Audited accounts, one file per year | 3–5 | Balance sheet, profit and loss, notes; some have filler pages |
| CA certificate | 1 | Turnover and net worth |
| Purchase orders | 2 | One to three |
| Completion certificates | 1 | One per order |
| ISO 9001 certificate | 1 | |
| EMD bank guarantee, or Udyam certificate with bid-securing declaration | 1–2 | |
| Integrity Pact | 3 | |
| Non-debarment declaration | 1 | |
| Local-content certificate | 1 | |
| Manufacturer's authorisation | 1 | Dealers only |
| Price bid | 1 | Stored in a separate folder |

Real certificates are usually one page, so we do not pad them to two (D15).

**Variety:** four typefaces, five letterhead layouts, four date styles, figures in rupees, lakh or crore, and different wording by issuer. About a third of ordinary documents are lightly scanned. File names say nothing about the contents.

## Edge cases

| Tag | Reporting | Tuning | True status | Expect review? |
| --- | --- | --- | --- | --- |
| `missing_year` | 1 | 1 | C1 MISSING | No |
| `turnover_just_below` (98%) | 1 | | C1 FAIL | No |
| `conflicting_turnover` | 1 | 1 | C1 FAIL, using audited accounts | Yes |
| `heavy_scan` | 2 | 1 | All PASS | No |
| `hindi_certificate` | 1 | | C2 PASS | No |
| `related_product` | 2 | 1 | C2 FAIL | Yes |
| `no_completion_certificate` | 1 | | C2 MISSING | No |
| `iso_expired` (9 days before) | 1 | | C4 FAIL | No |
| `emd_short_amount`, `emd_short_validity` | 1 each | | C5 FAIL | No |
| `unsigned_integrity_pact` | 1 | | C6 FAIL | No |
| `medium_claims_exemption` | 1 | | C5 FAIL | No |
| `trader_claims_exemption` | 1 | | C5 FAIL | No |
| `related_bidders` | 2 | | All PASS, with a warning | No |
| `hidden_instruction` | 1 | | C3 FAIL, with a warning | No |
| `amounts_in_words` | 1 | | C1 and C5 PASS | No |

Two tags can share a bidder. Three bidders have ordinary failures with no tag: too little experience (C2), no declaration (C7) and no authorisation (C8).

The bidder with the hidden instruction also has negative net worth, so obeying the instruction would visibly change the answer.

## Price bids

| Design condition | How it is met |
| --- | --- |
| The cheapest price stays sealed | It belongs to the bidder at 98% of the turnover limit |
| L1 is large, not an MSE and Class-II | ₹37,900 each |
| MSEs fall within L1 + 15% | Two qualify at first; a third if its missing accounts arrive |
| A Class-I supplier falls within L1 + 20% | The lowest is 5% above L1 |

## Clarification replies

| Reply | Correct outcome |
| --- | --- |
| Missing accounts supplied | C1 becomes PASS |
| Missing completion certificate supplied | C2 becomes PASS |
| A new order offered by a `related_product` bidder | No change; warn of a material change |

## Golden labels

One JSON file per bidder in `data/labels/T1/`: status, whether review is expected, true values, evidence file and page, tags, warnings, and document types. Expected statuses for problem bidders are also written by hand in the scenario list, and a test compares the two.

## Safeguards

- A fixed seed: the same command gives identical files.
- Every page says "SAMPLE", and identity numbers contain the word.
- File names and PDF properties never reveal the answer.
- A test scans generated text for a list of real organisations.

## Known limits

Synthetic documents are tidier than real ones. There are no handwritten forms, photographs of pages, or stamps over key figures. Good results here do not prove good results on real bids.
