# 4. User stories

Each criterion below is numbered (for example `US-07.2`) and will map to at least one automated test.

| ID | Story | Priority | Screen |
| --- | --- | --- | --- |
| US-01 | See all tenders and their progress | Must | 1 |
| US-02 | Confirm the evaluation criteria | Must | 2 |
| US-03 | See bid processing status | Must | 3 |
| US-04 | Be warned of suspicious text and related bidders | Must | 3 |
| US-05 | See the evaluation matrix | Must | 4 |
| US-06 | See the evidence for a finding | Must | 5 |
| US-07 | Accept or override with a reason | Must | 5 |
| US-08 | Have uncertain findings routed to me | Must | 4, 5 |
| US-09 | Draft a clarification request | Must | 6 |
| US-10 | Track clarification deadlines | Should | 6 |
| US-11 | Re-evaluate after a reply | Must | 6 |
| US-12 | Approve the technical report | Must | 7 |
| US-13 | Open prices for qualified bidders only | Must | 7 |
| US-14 | Rank bids and apply preferences | Must | 7 |
| US-15 | Export the comparative statement | Must | 7 |
| US-16 | Export a bidder's defensibility record | Must | 8 |
| US-17 | Read the audit log | Must | 8 |
| US-18 | See measured model quality | Should | 10 |
| US-19 | Estimate benefits and ROI | Must (simple), Should (full) | 9 |
| US-20 | Reset the demo | Must | All |
| US-21 | Upload a tender and its bids | Local only | Upload: Files |
| US-22 | Confirm criteria the AI suggests for any tender | Local only | Upload: Criteria |
| US-23 | See each bidder's answer with its page | Local only | Upload: Results |
| US-24 | Give points and say who qualifies | Local only | Upload: Points |
| US-25 | Keep private and price files closed | Local only | Upload: all |
| US-26 | See and confirm how the winner is chosen | Proposed | 2 |
| US-27 | Give technical marks | Proposed | New: Technical marks |
| US-28 | Rank by combined score | Proposed | 7 |
| US-29 | Check the tender fee and bid validity first | Proposed | 4, 5 |
| US-30 | Decide on an abnormally low price | Proposed | 7, 8 |
| US-31 | Test a real Indian QCBS tender privately | Proposed, local only | Upload: all |

## Acceptance criteria

### US-01 Tender list
As a procurement head, I want each tender's progress so I can see what is stuck.
1. **Given** a tender is in evaluation, **when** I open Tenders, **then** I see its stage, bids received, share of findings decided and days elapsed.

### US-02 Confirm criteria
As an officer, I want to confirm the criteria so evaluation follows the published tender.
1. **Given** suggested criteria, **when** I open setup, **then** each shows its rule type, parameters and source clause, including any corrigendum change.
2. **Given** unconfirmed criteria, **when** I open the matrix, **then** I am asked to confirm them first.
3. **Given** price bids are open, **when** I try to edit a criterion, **then** it is locked.

### US-03 Bid intake
As an officer, I want processing status so I know which bids are ready.
1. **Given** processed bids, **when** I open intake, **then** each bidder shows its documents, types and scan quality.
2. **Given** a page below the scan-quality limit, **then** it is marked and linked.

### US-04 Warnings
As an officer, I want unusual signals raised so I can look into them.
1. **Given** a document with text aimed at an AI, **when** it is processed, **then** the bid shows a warning quoting the text, and its findings match those produced without that text.
2. **Given** two bidders share an address, director, phone or bank account, **then** both show "Possible related bidders" and no status changes.

### US-05 Evaluation matrix
As an officer, I want bidders against criteria so I can see the whole tender.
1. **Given** results exist, **when** I open the matrix, **then** every bidder and criterion shows a status in words and a confidence level.
2. **When** I filter by status or criterion, **then** only matching bidders remain.
3. **When** I choose "Needs review first", **then** bidders with undecided review items come first.

### US-06 Evidence
As an officer, I want the source page so I can verify a finding myself.
1. **Given** a finding with evidence, **when** I open it, **then** the PDF opens at the cited page with the text highlighted.
2. **Given** a calculated rule, **then** I see each input, the formula, the limit and the result.
3. **Given** Hindi evidence, **then** the original and the translation appear together.

### US-07 Accept or override
As an officer, I want to record my decision so the outcome is mine.
1. **When** I accept, **then** my decision, role and time are recorded in one click.
2. **When** I override without choosing a reason, **then** it is not saved.
3. **Given** an override, **then** the original finding remains visible.
4. **Given** the auditor role, **then** no decision controls are available.
5. **Given** any finding, **then** no bidder is "not qualified" until an officer confirms it with a reason.

### US-08 Confidence routing
As an officer, I want uncertain items separated so I spend time where judgement is needed.
1. **Given** confidence below the threshold, **then** the status is "Needs review", never Meets or Does not meet.
2. **Given** a "similar work" case about a related product, **then** it is "Needs review" with the model's reason.
3. **Given** conflicting documents, **then** both values and sources are shown.

### US-09 Draft a clarification
As an officer, I want requests drafted so I can send them quickly and fairly.
1. **Given** gaps, **then** they are grouped as "missing" and "present but does not meet".
2. **Given** a gap that the rules do not allow to be clarified, **then** it cannot be added and the rule is shown.
3. **When** I create a request, **then** I can edit it before sending, and it asks for no change in price or substance.

### US-10 Track clarifications
As an officer, I want deadlines tracked so none are missed.
1. **Given** a sent request, **then** I see the time left on the simulated clock.
2. **When** the deadline passes without a reply, **then** the finding returns to me for a decision and is not failed automatically.

### US-11 Re-evaluate a reply
As an officer, I want a reply checked so I can close the gap.
1. **When** I simulate a reply with the missing document, **then** the affected finding updates, needs a new decision, and keeps its earlier version.
2. **Given** a reply with new evidence of eligibility, such as a new order, **then** a warning says it may materially change the bid, and the finding does not change.

### US-12 Technical report
As a chair, I want a complete report so I can approve it.
1. **Given** undecided findings, **then** approval is blocked and they are listed.
2. **When** I approve, **then** qualified and not-qualified bidders are listed with reasons and technical decisions lock.
3. **Given** the officer role, **then** I cannot approve.

### US-13 Open price bids
As a chair, I want only qualified prices opened so the process is fair.
1. **Given** no approval, **then** no price can be opened.
2. **When** prices are opened, **then** bidders who are not qualified stay "Sealed", and their prices are neither shown nor loaded.

### US-14 Rank and apply preferences
As an officer, I want ranking and preferences calculated so the award follows the rules.
1. **Given** opened prices, **then** L1 is the lowest evaluated bid among qualified bidders.
2. **Given** eligible MSEs, **then** those within L1 + 15% are offered 25% at L1's price, and those outside are not.
3. **Given** L1 is not Class-I, **then** Class-I suppliers within L1 + 20% are offered half the remainder, lowest first.
4. **Given** a bidder declines to match, **then** the next eligible bidder is offered the share, or it returns to L1.
5. **Given** the official worked examples, **then** the engine reproduces each published allocation.
6. **Given** a medium enterprise or a trader, **then** no MSE preference applies.

### US-15 Comparative statement
As an officer, I want the comparison exported so it can go on file.
1. **When** I export, **then** the PDF and CSV contain ranks, prices, each preference step and the final quantities.
2. **Then** quantities add up to the tender quantity.

### US-16 Defensibility record
As an auditor, I want one record per bidder so I can check the decision.
1. **When** I export, **then** it shows each criterion, evidence reference, AI finding, human decision, reason, reviewer and time.

### US-17 Audit log
As an auditor, I want every event so I can trace what happened.
1. **When** a finding, decision, clarification, approval or opening occurs, **then** an entry is added.
2. **Given** approval, **then** earlier entries cannot be changed or removed in the app.

### US-18 Model quality
As a product leader, I want measured quality so I can judge the system fairly.
1. **Given** an evaluation run, **then** each criterion shows its metrics, generated from result files.
2. **Then** the baseline and the model appear side by side.
3. **When** I choose an error, **then** its document and explanation open.

### US-19 ROI
As a procurement head, I want to change the inputs so the estimate fits my organisation.
1. **When** I change an input, **then** all outputs update and match the published formulas.
2. **Then** every input is labelled "illustrative assumption".
3. **When** I choose a preset, **then** its values load.

### US-20 Reset
As a presenter, I want a clean start so each demo is the same.
1. **When** I confirm a reset, **then** decisions, clarifications, the log and the clock return to their starting state.

### US-21 Upload
As a tester, I want to use my own documents so I can judge the product on work I know.
1. **When** I add a zip with a folder or zip per bidder, **then** the files are sorted by bidder.
2. **Given** I have no tender document, **when** at least two bids filled in the same form, **then** the form is recovered without the bidders' answers.
3. **Then** no AI step starts until I have seen its expected cost and spending limit and pressed its button.
4. **When** I delete a tender, **then** all its files, results and decisions are removed from the computer.

### US-22 Criteria for any tender
1. **Then** each suggested criterion shows its clause on the tender page, and one whose quote is not printed there is marked.
2. **When** I confirm, **then** only the criteria I kept are checked. Changing them clears the results.
3. **Given** a numbered part of the tender asks the bidder something and no criterion covers it, **then** the program adds it, marked, and tells me.

### US-23 Results
1. **Then** each result is Answered, Gap, Not found or Check, with quotes highlighted on the page.
2. **Given** the AI's quote is not printed in the bid, or the page is hard to read, **then** the result is Check.
3. **When** I change the AI's result, **then** I must give a reason, and both are logged.

### US-24 Points
1. **Then** only people give points. The program adds them up and compares the total with the pass mark.
2. **When** I finish, **then** every bidder who does not qualify has a reason.

### US-25 Private and price files
1. **Then** files whose names suggest medical, identity or confidential content are left out unless I choose otherwise.
2. **Then** price files are never sent to the AI, and open only for bidders who qualify.

### US-26 How the winner is chosen
As an officer, I want to see the selection method so the evaluation follows the published tender.
1. **When** I open setup, **then** I see L1 or QCBS and, for QCBS, the minimum marks, both weights, the formula and their source clause.
2. **Given** weights that do not add up to 100%, **then** the criteria cannot be confirmed.
3. **Given** a technical weight above the official limit for that kind of purchase, **then** a warning names the limit and its source.
4. **Given** T1, **then** the method is L1 and its results are unchanged.
5. **When** I switch tenders, **then** each keeps its own decisions and log.

### US-27 Technical marks
As a committee member, I want to mark each bid against the published scheme so quality is judged fairly.
1. **Given** a countable item, **then** I see the facts, their pages, the published scale and the calculated marks, and I confirm or change them. A change needs a reason.
2. **Given** a judgement item, **then** I see what the bid says and its pages, and no suggested mark. I choose a published rating.
3. **Given** a mark above the item's maximum, **then** it is not saved.
4. **Given** missing marks, **then** the technical report cannot be approved.
5. **Given** a total below the minimum, **then** the app shows the shortfall, and the bidder becomes "not qualified" only when a person confirms it with a reason.
6. **Given** the demo, **then** one button fills in sample committee marks, labelled as samples.

### US-28 Combined ranking
As an officer, I want the combined scores worked out in front of me so I can defend the result.
1. **Given** opened prices, **then** the comparative statement shows marks, technical score, price, price score, both weighted parts, combined score and rank.
2. **Given** a bidder below the minimum marks, **then** its price stays "Sealed" and is not loaded.
3. **Given** equal combined scores, **then** the higher technical score ranks first.
4. **Given** the manual's worked examples, **then** the ranking is the same as published.
5. **Then** the statement says that Make in India and MSE price matching were not applied, and why.
6. **When** I export, **then** the PDF and CSV contain every step.

### US-29 Opening checks
As an officer, I want the basics checked first so I know early which bids have a problem.
1. **When** I open the matrix, **then** tender fee, EMD and bid validity appear together, before eligibility.
2. **Given** a payment receipt, **then** its amount and date are compared with the tender, and highlighted.
3. **Given** a claimed fee exemption, **then** it counts only with a certificate for a micro or small enterprise that is not a trader.
4. **Given** a stated validity shorter than the tender asks, **then** the finding is "Does not meet" and shows both dates.
5. **Given** a failed opening check, **then** the bid's other criteria are still evaluated, and it stays in until a person decides with a reason.
6. **Given** a tender with no fee, **then** the check is "Meets", with that reason.

### US-30 Abnormally low price
As a chair, I want unusually low prices flagged so we ask before we award.
1. **Given** a qualified price more than 30% below the estimate, **then** it is flagged with the calculation and the official source.
2. **Given** at least five qualified bids and a price below the set share of the others' average, **then** it is flagged with the calculation, marked as our own assumption.
3. **When** a bid is flagged, **then** a request for a written price analysis is drafted, and the ranking says "Provisional".
4. **When** the committee accepts or rejects the price, **then** a reason is required. The app never rejects it.
5. **Given** a rejection, **then** the ranking is recalculated without that bid, and the earlier one stays in the log.
6. **Then** the flag, calculation, explanation and decision appear in the comparative statement and the bidder's record.

### US-31 A real Indian tender
As a product owner, I want one real QCBS tender tested so I know how the product copes with Indian documents.
1. **Given** a tender and its corrigendum, **then** each criterion is marked unchanged, changed, removed or added, with the page of both versions.
2. **Given** a rule the tender does not state, **then** the app says so, and any value a person enters is marked as an assumption.
3. **Given** two clauses that disagree, **then** both are listed with their pages, and neither is chosen for me.
4. **Then** the official evaluation summary is never sent to the AI, and a test enforces it.
5. **Then** no file, bid or name from this test is stored in the repository.
