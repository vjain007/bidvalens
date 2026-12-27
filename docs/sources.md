# Sources

Public documents behind each domain rule, read on 27 December 2026. Rules are stored as configuration because they change. This is a prototype, not legal advice.

## Documents

| ID | Document | Status |
| --- | --- | --- |
| S1 | [Manual for Procurement of Goods, second edition, 2024](https://nitdelhi.ac.in/wp-content/uploads/2024/08/Manual-for-Procurement-of-Goods.pdf), Department of Expenditure | Relevant clauses read |
| S2 | [Manual for Procurement of Non-Consultancy Services, 2025](https://finance.delhi.gov.in/sites/default/files/Finance/generic_multiple_files/mfponcs_2025.pdf), Department of Expenditure | Relevant clauses read, including Annexure 21 |
| S3 | [Public Procurement (Preference to Make in India) Order 2017, revised 19 July 2024](https://www.dot.gov.in/static/uploads/2026/05/2dcea4c9d16dac8330428634a661b440.pdf), DPIIT | Read, paragraphs 1–9 |
| S4 | [FAQs on the Public Procurement Policy for MSEs Order 2012](https://www.dcmsme.gov.in/NewFAQs01022022.pdf), Ministry of MSME, 2022 | Relevant answers read |
| S5 | [General Financial Rules 2017, amended to 31 July 2024](https://iitk.ac.in/centralstores/data/GFR_2017_Amended_upto_31-07-2024.pdf) | Rules 163, 170 and 173 read |
| S6 | [CVC Office Order 68/10/05, 25 October 2005](https://newmangaloreport.gov.in/index.php/sites/default/files/docs/tenders%20and%20procurement/25.10.2005%20Tender%20negotiations%20with%20L1%20.pdf), negotiation with L1 | Read. A later circular, 4/3/07, exists and was not read in full |
| S7 | Department of Expenditure OM F.1/4/2021-PPD, 18 May 2023, on applying both preferences together | **Original not obtained.** Used through S2 Annexure 21, which cites and explains it |

## Rules used

| Rule | Value | Source |
| --- | --- | --- |
| Only criteria in the tender may be used to evaluate | — | S1, qualification clauses |
| Price bids open only for technically compliant bidders; others stay unopened | — | S1 4.13.2 and 7.4; S5 Rule 163 |
| Clarifications: no change to price or substance | — | S1 7.3.5 |
| Missing documents may be sought only if they existed before opening. A missing completion certificate may be requested; a new supply order may not | — | S1 7.3.5 |
| Missing EMD, or an exemption claim without proof, makes a bid unresponsive | — | S1 7.3.1 |
| A bid without a signed Integrity Pact is rejected | — | S1 3.3 |
| Bid security range | 2–5% of estimated value | S1 6.1.1; S5 Rule 170 |
| Bid security validity | 45 days beyond bid validity | S1 6.1.1 |
| Turnover threshold guide | 40–80% of estimated cost, average of three years | S1 Annexure 9 |
| Net worth | Not negative. The sample also bars erosion above 30% over three years; T1 does not use that part | S1 Annexure 9 |
| Similar work: 1 × 80%, 2 × 50% or 3 × 40% over seven years | By value in S2, for services | S2 5.1.9. `[ASSUMPTION]` T1 applies the pattern to quantity, as the brief asks |
| Words prevail over figures; unit price prevails over total | — | S1 7.3.2 |
| MSE price band and share | L1 + 15%; 25% of the order | S1 1.10; S4 Q8 |
| MSE benefits cover micro and small only, and exclude traders | — | S1 1.10; S4 Q18 and Q49 |
| Class-I and Class-II local content | At least 50%; at least 20% | S3 para 5 |
| Make in India margin and share | L1 + 20%; 50% of the order for divisible goods | S3 paras 3A and 6 |
| Local-content proof at or below ₹10 crore | Self-certificate; above that, an auditor or accountant's certificate | S3 para 9 |
| Order of the two preferences | MSE first, then Class-I on half of the remainder | S2 Annexure 21, scenario 3 |
| Common control, or a relationship between bidders, may be a conflict of interest | — | S1, conflict of interest clause |
| Negotiation with L1 only, exceptional and with recorded reasons | — | S6; S1 7.5.9 |

## Where sources disagree or are unclear

1. **Several MSEs within L1 + 15%.** S4 offers the 25% to the lowest MSE only, then the next if it declines. S1 shares it proportionately, and S2's examples share it equally. We follow S2, the newest, and keep `lowest_only` as a setting.
2. **Make in India share when an MSE has already received some.** S2's text can be read two ways, but its worked example gives half of the remaining quantity. We follow the example.
3. **Rounding.** S2's examples round each allocation up (12.5 to 13, 37.5 to 38). We do the same.
4. **S2 covers services.** T1 is goods. S2 explains guidance issued for both orders and its example is a goods purchase, so we apply it to T1. `[ASSUMPTION]`
5. **Oil and gas local-content policy (PP-LC, 2020).** Its current status could not be confirmed. T1 uses S3. This needs checking before any real use.
