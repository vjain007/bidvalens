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
| US-19 | See the savings on each tender | Must | 9 |
| US-20 | Reset the demo | Must | All |
| US-21 | Upload a tender and its bids | Local only | Upload: Files |
| US-22 | Confirm criteria the AI suggests for any tender | Local only | Upload: Criteria |
| US-23 | See each bidder's answer with its page | Local only | Upload: Evaluation, Evidence |
| US-24 | Give points, recommend who qualifies, and get the chair's approval | Local only | Upload: Quality marks, Report |
| US-25 | Keep private and price files closed | Local only | Upload: all |
| US-26 | See and confirm how the winner is chosen | Must | 2 |
| US-27 | Give quality marks | Must | New: Quality marks |
| US-28 | Rank by combined score | Must | 7 |
| US-29 | Check the tender fee and bid validity first | Must | 4, 5 |
| US-30 | Decide on an abnormally low price | Must | 7, 8 |
| US-31 | Test a real Indian QCBS tender privately | Parked | None |
| US-32 | Be guided on every screen | Must | All |
| US-33 | Sign in and see only what my role allows | Must | All |
| US-34 | Reject a bid for a security breach | Must | Officer |
| US-35 | See where each price preference comes from | Must | All |
| US-36 | Add my own tender from the main screen | Must | Officer |
| US-37 | Email a clarification for real and see the reply | Should | Officer |
| US-38 | Choose which AI reads my tender | Local only | Upload: Add files |
| US-39 | Finish the sample without knowing tenders | Must | Guide |
| US-40 | See how the product was made | Should | How this was built |
| US-41 | Upload a small tender online | Should | Test your own tender |
| US-42 | Settle prices and name the winner of an uploaded tender | Should | Report and prices |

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
1. **Given** a sent request, **then** I see the time left on the demo date, and one button skips to the deadline.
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

### US-19 Savings by tender
As a procurement head, I want to see the rupees saved on each tender so I can judge the benefit from real work.
1. **Given** a tender whose bids the AI has checked, **then** I see its hours by hand, its hours with BidVaLens and the rupees saved, matching the published formulas. The software's cost is left out, and the page says so.
2. **Then** every input is labelled "illustrative assumption" and can be changed.
3. **Then** I see a total for all tenders.
4. **When** the bids of an uploaded tender have been checked, **then** it is added to the list and the total.
5. **When** every finding of a tender is decided, **then** the sign-off screen shows its estimated time, and the printed report ends with a note that calls it an estimate and not part of the evaluation.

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
1. **Then** uploaded tenders use the same menu, table, evidence screen and words as the samples: Meets, Does not meet, Missing or Needs review. A quality question says Answered, because people judge it.
2. **Given** the AI's quote is not printed in the bid, the page is hard to read, a document is only mentioned, or a scanned code may be misread, **then** the result is Needs review.
3. **When** I change the AI's result, **then** I must give a reason, and both are logged.
4. **Then** clear results can be accepted together, but quality questions outside a scored part, gaps and doubts are decided one by one.
5. **Then** the screens say that the AI's accuracy on this tender has not been measured.
6. **When** a bid has gaps, **then** I can write to the bidder and record the reply, which changes no result by itself.

### US-24 Points
1. **Then** only people give points. The program adds them up and compares the total with the pass mark.
2. **Then** my recommendation is filled in from the decisions, and every bidder who does not qualify has a reason.
3. **Given** an undecided result or a missing mark, **then** the report cannot be sent to the chair.
4. **When** the chair returns the report, **then** I see why and can change it. While the chair has it, nothing can change.
5. **Then** only the chair can approve the report and open the prices.

### US-25 Private and price files
1. **Then** files whose names suggest medical, identity or confidential content are left out unless I choose otherwise.
2. **Then** price files are never sent to the AI, and open only for bidders who qualify, after the chair approves.
3. **Then** the totals inside each opened file are compared on this computer, and a difference is flagged.

### US-26 How the winner is chosen
As an officer, I want to see the selection method so the evaluation follows the published tender.
1. **When** I open the criteria, **then** I see lowest price or QCBS and, for QCBS, the minimum marks, both weights and the clause.
2. **Given** T1, **then** the method is lowest price and its results are unchanged.
3. **When** I press the tender button at the top of any screen, **then** I see the other tender, and each keeps its own decisions and log.

### US-27 Quality marks
As a committee member, I want to mark each bid against the published scheme so quality is judged fairly.
1. **Then** I see each item, its maximum, the bidder's proposal, and the sample marks, labelled as samples. The AI suggests none.
2. **Given** a mark above the maximum or missing, **then** the marks cannot be confirmed.
3. **Given** a total below the minimum, **then** the shortfall is shown before I confirm, and that bidder does not go further.
4. **Given** missing marks, **then** the technical report cannot be approved.

### US-28 Combined ranking
As an officer, I want the combined scores worked out in front of me so I can defend the result.
1. **Given** opened prices, **then** the comparative statement shows marks, technical score, price, price score, combined score and rank.
2. **Given** a bidder below the minimum marks, **then** its price stays sealed and is not loaded.
3. **Given** equal combined scores, **then** the higher technical score ranks first.
4. **Given** the manual's worked examples, **then** the ranking is the same as published.
5. **Then** the statement says that Make in India and MSE price matching were not applied, and why.
6. **When** I export, **then** the PDF and CSV contain every step.

### US-29 Opening checks
As an officer, I want the basics checked first so I know early which bids have a problem.
1. **Given** a payment receipt, **then** its amount and date are compared with the tender, and highlighted.
2. **Given** no receipt, **then** an exemption counts only with a certificate for a micro or small firm that is not a trader.
3. **Given** a stated validity shorter than the tender asks, **then** the finding is "Does not meet" and shows both dates.
4. **Given** a failed check, **then** the bid stays in until a person decides with a reason.

### US-30 Abnormally low price
As a chair, I want unusually low prices flagged so we ask before we award.
1. **Given** a price more than 30% below the estimate, **then** it is flagged with the calculation. Exactly 30% is not flagged.
2. **When** a bid is flagged, **then** a request for a written explanation is drafted, and the ranking says "Provisional".
3. **When** the chair accepts or rejects the price, **then** a reason is required. The app never rejects it.
4. **Given** a rejection, **then** the ranking is recalculated without that bid.
5. **Then** the flag, calculation and decision appear in the comparative statement, the bidder's record and the log.

### US-31 A real Indian tender
Parked by the owner on 30 December 2026.

### US-32 Guidance on every screen
As someone who has never seen a tender, I want each screen to tell me where I am and what to do so I can finish without help.
1. **Then** every screen shows the steps, the current one, what to do now and why it matters.
2. **When** the next action is on another screen, **then** a button takes me there. When it needs another role, a button leads to that person's sign-in.
3. **Then** new terms are explained on the screen that uses them.
4. **When** I complete a step, **then** the guidance moves on by itself.
5. **When** I finish a tender, **then** I am offered its record and the other tender.
6. **Then** clear results are accepted in one step, and every gap, flaw or doubt is brought to a person one by one.

### US-33 Sign-in and roles
As a member of the committee, I want to sign in as myself so I can only see and do what my role allows.
1. **Given** nobody is signed in, **then** no tender is shown.
2. **When** I sign in, **then** the menu shows only my screens, and other addresses refuse to open.
3. **Given** an action outside my role, **then** it is refused, not only hidden.
4. **Then** the log and records name the person who decided.
5. **Then** the sign-in never asks for a password and says that it is a demonstration.

### US-34 Security breach
As an officer, I want to reject a bid that hides text aimed at the AI.
1. **Given** hidden text, **then** a red box shows it, its page and the rules that apply.
2. **Given** the bidder has not been heard, **then** the bid cannot be rejected for it.
3. **When** I reject or keep the bid, **then** a reason is required and both the report and the record show it.
4. **Given** an undecided breach, **then** the report cannot be approved.

### US-35 Sources of price preferences
As an auditor, I want each preference to cite its source.
1. **Then** the comparative statement links the tender clause and the government document, with the page.
2. **Then** the downloaded statement lists the same sources.

### US-36 My own tender
As an officer, I want to add my tender and bids from the main screen.
1. **Then** "Your own tender" stands beside the sample tenders.
2. **When** I give a name and choose files, **then** one button creates the tender and adds them.
3. **Then** each step says what to do now.
4. **Given** the public copy, **then** it explains why uploading is not possible there.

### US-37 Real email
As an officer, I want to email a clarification to an address I choose so I can test the whole exchange.
1. **Given** the local program with email set up, **when** I type an address, **then** the letter goes to it, marked as a test.
2. **Given** a failed send, **then** the reason is shown and nothing is recorded as sent.
3. **When** a reply arrives, **then** the app shows its text and lists its attachments by name, and the log records it.
4. **Then** a reply never changes a finding by itself. The officer decides.
5. **Given** the public copy, **then** no real email is offered.
6. **Then** the screen explains how to test it and shows the buyer's address. A new email to that address counts if it comes from the same person and carries the letter's code.

### US-38 Choice of AI
As an officer, I want to choose which AI reads my tender so I control where the bids go and what it costs.
1. **Then** I can choose OpenAI, an open source model at a hosting company, or an open source model on this computer.
2. **Then** each choice says where the documents' text goes, and that only OpenAI has been tested with BidVaLens.
3. **Given** a choice that is not set up, **then** it cannot be chosen, and the screen says what is missing.
4. **Given** the local choice, **then** nothing leaves the computer, and models that run elsewhere are refused.
5. **Given** a text longer than the AI can read at once, **then** it is split, never cut off without saying so.
6. **Then** the log records which AI and model were used.

### US-39 Finish the sample
As a visitor who knows nothing about tenders, I want to try a few checks and move on so I can see the whole process.
1. **Given** the clear results are accepted in the valve tender, **then** the guide leads me through two checks: a missing paper and a judgement.
2. **Given** checks are still open in a sample tender, **when** I press "Fill in the other N for me", **then** sample decisions are added, mine are kept, and I land on the next step.
3. **Then** the screen says that in a real tender an officer decides each of them, and the report, records and log mark the sample ones.
4. **Given** the guide is scrolled out of sight, **then** the next step stays at the bottom of the screen.
5. **Given** an uploaded tender, **then** nothing can be filled in for me.
6. **Given** a new browser tab, **then** both samples are at step 1 and the sign-in points to the evaluation officer. A refresh keeps my work.
7. **Given** my first visit, **then** one screen explains what the software does, how it works, what I will do and how to find my way. I can open it again without losing work.

### US-40 How this was built
As a hiring manager, I want to see how the product was made so I can judge the thinking behind it.
1. **Then** one screen shows each stage from the problem to the pilot plan, with a link to its document.

### US-41 Upload online
As an invited tester, I want to try my own small tender on a website so I need not install anything.
1. **Given** no invite code, **when** I open the upload page, **then** I see the limits and cannot upload.
2. **Given** I have entered, **when** I upload, **then** no other visitor can see my files, and they are deleted within 24 hours.
3. **Given** a file, a tender or the day's AI money is over its limit, **when** I go on, **then** I am told which limit and nothing is spent.
4. **When** I reset my tender, **then** my files stay read, and the results, decisions and log are cleared.

### US-42 Settle prices and result
As a committee chair, I want one valid price for each bidder so that the lowest valid bid can be recommended.
1. **Given** two totals that differ, **when** the prices are open, **then** I see how far apart they are, which line explains it, and the tender's own rule if it was found.
2. **Given** a price is not settled, **when** I try to record the result, **then** I cannot.
3. **Given** every price is settled, **then** valid prices are listed from the lowest. Choosing another bidder needs a reason.
4. **Given** the tender also gives marks for quality, **then** no winner is suggested from the price.
5. **Given** a price file with quantity, unit rate and amount, **then** code multiplies them, and a total that is different is flagged.
