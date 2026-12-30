# 5. Domain model

```mermaid
erDiagram
    BUYER ||--o{ TENDER : publishes
    TENDER ||--|{ CRITERION : defines
    TENDER ||--|{ PREFERENCE : configures
    TENDER ||--o{ BID : receives
    BIDDER ||--o{ BID : submits
    BID ||--|{ DOCUMENT : contains
    BID ||--|| PRICE_BID : "seals separately"
    DOCUMENT ||--|{ PAGE : has
    BID ||--|{ FINDING : "is assessed by"
    CRITERION ||--o{ FINDING : "is tested by"
    FINDING ||--o{ EVIDENCE : cites
    PAGE ||--o{ EVIDENCE : locates
    FINDING ||--o{ OFFICER_ACTION : "is decided by"
    BID ||--o{ CLARIFICATION : "may need"
    TENDER ||--o| COMPARATIVE_STATEMENT : "ends in"
    PRICE_BID }o--o| COMPARATIVE_STATEMENT : "ranked in"
    TENDER ||--o{ AUDIT_EVENT : records
```

| Entity | Key facts |
| --- | --- |
| Buyer | Fictional organisation |
| Tender | Type, quantity, estimated value, due date, bid validity, stage |
| Criterion | ID, text, rule type, parameters, source clause, whether a gap can be clarified |
| Bidder | Name, address, directors, manufacturer or dealer, MSE category, local-content class |
| Bid | One bidder's submission to one tender; processing status and warnings |
| Document, Page | Type, file, page number, scan quality, language |
| Finding | Status, reason, confidence, calculation steps, version |
| Evidence | Document, page, box, original text, translation, value |
| OfficerAction | Accept or override, reason, role, time |
| Clarification | Gaps, letter, deadline, reply, outcome |
| PriceBid | Unit price, total, taxes, sealed or opened |
| Preference | Margin, share, order, eligibility rules |
| ComparativeStatement | Ranking, preference steps, final quantities |
| AuditEvent | Who, what, when, before and after |

## Rule types

| Type | Used by | Decided by |
| --- | --- | --- |
| Threshold on an average | C1 | Code |
| Structured rule plus judgement | C2 | Code for quantity and dates; model suggests "similar"; person decides doubtful cases |
| Sign or simple threshold | C3 | Code |
| Date validity | C4 | Code |
| Amount and date, or exemption | C5 | Code |
| Presence and signature | C6, C7 | Detection, then code |
| Conditional presence | C8 | Code. "Not applicable" for manufacturers is recorded as PASS with that reason |

## T1 values

All `[ASSUMPTION]`, chosen within the ranges in `sources.md`.

| Item | Value | How it was set |
| --- | --- | --- |
| Quantity | 2,400 valves | Low thousands |
| Estimated value | ₹9,60,00,000 (₹9.60 crore) | ₹40,000 each |
| Bid due date | 16 November 2026 | After FY 2025-26 accounts are audited |
| Bid validity | 120 days, to 16 March 2027 | |
| C1 average turnover | ₹4,80,00,000 | 50% of estimate |
| C1 years | FY 2023-24, 2024-25, 2025-26 | Last three audited |
| C2 quantities | 1 × 1,920, 2 × 1,200 or 3 × 960 | 80%, 50%, 40% |
| C2 period | 17 November 2019 to 16 November 2026 | Seven years |
| C5 amount | ₹19,20,000 | 2% of estimate |
| C5 validity | To 30 April 2027 or later | Bid validity plus 45 days |
| MSE relaxation of C1 and C2 | None, stated in the tender | Permitted for safety-related items |
| Corrigendum | Lowered C1 from ₹5,76,00,000 (60%) and moved the due date from 2 November | Tests that amended rules are used |
| Order | Divisible | So preferences can split it |

## Which gaps can be clarified

| Gap | Allowed? | Why |
| --- | --- | --- |
| Accounts for one year missing | Yes | Historical document |
| Completion certificate missing for a listed order | Yes | The manual's own example |
| CA certificate and accounts disagree | Yes, explanation only | No new figures of substance |
| Valid ISO certificate existed but the old one was sent | Yes, if dated before opening | Historical document |
| New order offered to prove experience | No | New evidence of eligibility |
| EMD short, expired or missing | No | Changes a basic condition |
| Integrity Pact unsigned | No | Manual requires rejection |
| Average turnover below the limit | No | Nothing is missing |

"No" still leads to an officer's decision, never an automatic rejection. The EMD row extends the manual, which addresses missing EMD, to short or expired guarantees `[ASSUMPTION]`.
