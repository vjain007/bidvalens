# Decision log

| # | Date | Decision | Reason |
| --- | --- | --- | --- |
| D1 | 2026-12-27 | Next.js app, Python pipeline, JSON files between them, no database | Hosts free, easy to inspect, and Python has the strongest document tools |
| D2 | 2026-12-27 | Replay mode is the default | The demo works offline, without keys or cost, and shows results of a real run |
| D3 | 2026-12-27 | The product is named **BidVaLens**; the brief's "BidLens" refers to it | A hackathon project named BidLens AI exists. One web search for "BidVaLens" found no product; this is not a trademark check |
| D4 | 2026-12-27 | Golden labels hold the true status plus `review_expected` | Some cases should go to a person, which PASS, FAIL and MISSING cannot express. Routing is scored separately from correctness |
| D5 | 2026-12-27 | T1's L1 is a non-MSE, Class-II local supplier | Make in India preference applies only when L1 is not Class-I |
| D6 | 2026-12-27 | Preferences follow the 2025 manual's Annexure 21, and its worked examples become unit tests | It is official, recent and has checkable answers |
| D7 | 2026-12-27 | Rejected bidders' prices are never shown or described, including "the cheapest bidder was rejected" | A sealed price is unknown to everyone. Only the demo script may explain how the test data was designed |
| D8 | 2026-12-27 | Each gap is marked "can be clarified" or "cannot", by rule | The manual allows missing historical documents but not new evidence of eligibility |
| D9 | 2026-12-27 | T1's estimated value is ₹9.60 crore | Below ₹10 crore a local-content self-certificate is enough, matching the document set in the brief |
| D10 | 2026-12-27 | Extra edge case: a dealer with a Small Udyam certificate claims EMD exemption | Traders are excluded from MSE benefits. It is an easy rule to miss |
| D11 | 2026-12-27 | Confidence thresholds are set on 12 bidders and accuracy is reported on the rest | Tuning and marking on the same bids would flatter the result |
| D12 | 2026-12-27 | T2 is built after Phase 4 | T1 alone gives a complete demo |
| D13 | 2026-12-27 | Pain points and officer needs are marked `[ASSUMPTION]` | No first-hand research has been supplied yet |
| D14 | 2026-12-27 | 21 of 36 bidders carry an edge case, not about a third | Each case must appear in the 24 reported bidders, and tuning needs some too |
| D15 | 2026-12-27 | Certificates stay one page, below the brief's 2–6 page target | Real ones are; padding would make them less realistic |
| D16 | 2026-12-27 | T1 has a corrigendum that lowers the turnover limit from ₹5.76 crore to ₹4.80 crore | Realistic, and tests that the rules in force are used |
| D17 | 2026-12-27 | Pillow alone simulates scans; OpenCV is not used | Smaller install, same effect |
| D18 | 2026-12-27 | OpenAI `gpt-6-luna` reads the bids, through the `openai_compatible` adapter | The owner chose OpenAI. It is the cheapest current model on OpenAI's price page that accepts text and images, and measured about $0.008 per bid |
| D19 | 2026-12-27 | Each document is read twice, from OCR text and from the page image, and a value counts only if it is found on the page | Two different routes rarely make the same mistake; disagreement sends the finding to a person |
| D20 | 2026-12-27 | Review threshold frozen at 0.80 before the reporting run | On the 12 tuning bids, all 93 decided findings were right and 3 went to review. Those bids contain no clear FAIL, so false-fail behaviour is untested until the reporting run |
| D21 | 2026-12-27 | Quote the first blind result (98.3%), not the score after fixes | Two code faults were fixed after seeing the reporting bids, so the later score is no longer a fair test |
| D22 | 2026-12-27 | A reply may only document orders already named in the bid | A new order after opening is new evidence of eligibility, a material change |
| D23 | 2026-12-27 | Real public documents may be used for private testing, outside the repository | The owner approved it for 30 charity reports, knowing the licence is unconfirmed. Only scores are recorded. Everything in the repository stays synthetic |
| D24 | 2026-12-27 | The app stores an append-only list of actions and works out everything else from it | One source for the log, the locks and the current position, and replaying it gives the same result |
| D25 | 2026-12-27 | Ranking is written twice, in Python and TypeScript, and both are tested with the same official examples | The app has no server to call. Shared examples stop the two drifting apart |
| D26 | 2026-12-27 | Exports use the browser's print-to-PDF; screens use small own components, not shadcn/ui | Correct rupee signs and Hindi without a PDF library, and fewer dependencies |
| D27 | 2026-12-27 | Only the C1 limit can be corrected in the app | It can be recalculated exactly from saved values. Other changes need the bids read again |
| D28 | 2026-12-27 | Price readings are saved for bidders who might still qualify and loaded only after opening | If an officer qualifies another bidder, the app says the ranking is not final instead of leaving them out quietly |
| D29 | 2026-12-27 | Testers may upload real tenders, but only in a version that runs on the owner's computer | The owner asked for it. Real bids are confidential, so they stay in a private folder outside the repository, and only text goes to OpenAI. The public site stays static with synthetic data |
| D30 | 2026-12-27 | For uploaded tenders the AI suggests the criteria and a person confirms them | The valve tender's rules were written by hand; other tenders ask for other things |
| D31 | 2026-12-27 | Uploaded bids get Answered, Gap, Not found or Check, not PASS or FAIL. People give all points | The program does not know an unfamiliar tender's rules well enough to say a bidder passes, and quality is a human judgement |
| D32 | 2026-12-27 | Uploaded bids are read once, not twice | Whole bids are long. The guard is that each quote must be printed in the bid. Expect more mistakes than on the valve tender, and measure them |
| D33 | 2026-12-27 | The upload prompts are committed before the first run on real tenders, and that first score is reported unchanged | The developer has seen the official results of those tenders, so prompts must not be shaped by them |
| D34 | 2026-12-29 | Code adds a criterion for every numbered tender part that asks the bidder something and that the AI's list left out | On the first real tender the AI skipped the insurance question, and nothing later could have noticed. A person can untick what does not matter |
| D35 | 2026-12-29 | A ticked agreement counts as an answer unless the bidder's words contradict it. A question and its answer may be quoted apart, but both must be printed, a short answer beside its question | The first run raised 6 needless flags on ticked boxes and sent 10 correct answers to a person. These changes used only the first tender's results |
| D36 | 2026-12-29 | For uploaded tenders, a tick answers only fact requirements. Experience and quality questions need written text, and "No" is a gap where the tender asks for the thing | The energy tender fell from 24 to 20 of 49 because a tick counted for everything. Not yet measured: the rerun waits for the owner's approval |
| D37 | 2026-12-30 | The selection method is a setting in each tender's file. T1 stays lowest price | The tender decides the method, not the app or the country |
| D38 | 2026-12-30 | QCBS scales marks against the best bid | Both 2025 manuals do this |
| D39 | 2026-12-30 | No price matching under QCBS. Make in India is excluded by the manuals; MSE is unsettled | No source settles the second |
| D40 | 2026-12-30 | The committee enters quality marks. The AI suggests none | A suggested mark would steer the committee |
| D41 | 2026-12-30 | One low-price test: more than 30% below the estimate | It is the official rule. No Indian rule covers comparison with other bids |
| D42 | 2026-12-30 | T2 is a QCBS energy audit with 6 bids, replacing the maintenance contract in D12 | It shows what T1 cannot, in about five minutes |
| D43 | 2026-12-30 | The new checks appear only in T2 | T1's bids and blind score stay unchanged |
| D44 | 2026-12-30 | Guidance is worked out from the tender's state, on every screen | The app must explain itself to someone new to tenders |
| D45 | 2026-12-30 | The real Indian tender test is parked | The demo journey comes first |
| D46 | 2026-12-30 | Sign-in is simulated: three invented people, no password | Real sign-on needs a server and an identity service. A static site cannot keep anyone out, and the app says so |
| D47 | 2026-12-30 | The chair does not see the bid intake, clarification or upload screens | Separates checking from approving. `[ASSUMPTION]` Real buyers set their own roles |
| D48 | 2026-12-30 | A bid may be rejected for hidden text aimed at the AI, only after the bidder is asked | S1 3.2.4 allows rejection; S5 Rule 175(2) requires a hearing |
| D49 | 2026-12-30 | One program serves the demo and uploads, at port 4173. `start-upload.cmd` is removed | Uploads must work from the main screen |
| D50 | 2026-12-30 | The guide no longer offers to do all the checking. The presenter's shortcut stays in Demo controls | It also decided the gaps, which a person must do |
| D51 | 2026-12-30 | Real email uses the owner's AgentMail inbox, from the local program only | The key must never reach a browser or a public site |
| D52 | 2026-12-30 | An emailed reply is shown, not read by the AI, and its attachments are not opened | It costs nothing, and an email's words are not checked evidence |
| D53 | 2026-12-30 | A yearly ROI simulator was built for Phase 5, then replaced (commit 7651f24 has it) | See D54 |
| D54 | 2026-12-30 | The Savings page shows rupees saved on each sample and uploaded tender, without the software's cost. The yearly ROI case stays in `08-roi-model.md` only | Owner's request: a simulated scenario looked out of place beside real tenders |
| D55 | 2026-12-30 | The page is now "Time saved", opened from the top right, with hours before rupees | It covers all tenders, so it does not belong in one tender's menu. The evidence and the decision log are the main selling point |
| D56 | 2026-12-30 | Time saved appears where a tender is signed off, and as a closing note in the printed report. The header button from D55 is removed; the page behind it stays | It matters most at the decision. The report calls it an estimate and not part of the evaluation, because an audit record must not present an assumption as a fact |
| D57 | 2026-12-30 | Uploaded tenders use the samples' menu, table, evidence screen, words and finish | Two designs for one job confused the owner. Replaces the status words in D31; the same words do not mean the same measured accuracy, so the upload screens say it is unmeasured |
| D58 | 2026-12-30 | On uploaded tenders the officer recommends and only the chair approves and opens prices | Same separation as the samples. The chair can now open uploads (changes D47), except the Add files and Clarifications screens |
| D59 | 2026-12-30 | Uploaded tenders are not ranked on price. Only the totals inside each file are compared | Every tender lays out its prices and preferences differently, and a wrong ranking is worse than none |
| D60 | 2026-12-30 | The officer chooses the AI for each uploaded tender: OpenAI, a hosted open model, or a local one through Ollama | Owner's request. Bids are confidential, so where the text goes is a real choice. The log records it, and the screen says that only OpenAI has been tested |
| D61 | 2026-12-30 | The local AI uses Ollama's own address, asks for a 16,384-token window, and stops if a text does not fit | Ollama's usual window without a large graphics card is 4,096 tokens. A bid cut without notice would look like missing documents |
| D62 | 2026-12-30 | A tender's marks and due date are read from the whole tender in parts. Different due dates are all shown | Text after 800,000 characters was ignored without notice, which could miss a late amendment |
| D63 | 2026-12-30 | Tesseract stays the only OCR | It is already free and open source, and gives the position of each word, which the highlight and the quote check need. An AI can invent text that looks right |
| D64 | 2026-12-30 | The demo date and its +1 and +7 day buttons left the top bar. One button in Clarifications skips to the reply deadline | They confused the owner, and matter only while a reply is awaited |
| D65 | 2026-12-30 | In the sample tenders, the visitor tries two checks and the demo can fill in the rest. Each one is marked as a sample in the log and records (reverses D50) | A first-time visitor could not finish 52 checks. Uploaded tenders get no such button, because a real evaluation must not contain invented decisions |
| D66 | 2026-12-30 | The samples' progress and sign-in are kept for one browser tab, and the first sign-in points to the evaluation officer | A new visitor found the last one's work and role. Closing the tab now loses sample progress; uploads are kept by the local program |
| D67 | 2026-12-30 | A one-screen introduction comes before sign-in, and can be reopened from the top bar. It replaces the three-step explanation on the list of tenders | Visitors did not know what they were looking at. One short screen, because long introductions are skipped |
| D68 | 2026-12-31 | The accuracy page leads with the first blind run (175 of 178), not the later 179 of 179, and opens every mistake | A test already seen is not a test. The page is one plain screen instead of the brief's dashboard, because visitors are new to this |
| D69 | 2026-12-31 | The two-minute video is captioned pictures of the real app, without a voice, made by a script | It can be remade after any change, works with the sound off, and needs no extra tools |
| D70 | 2026-12-31 | Automatic checks on GitHub run on Windows and call no AI | They follow the same `setup.cmd` as a new user, and need no key |
| D71 | 2026-12-31 | The online upload version is built for Google Cloud Run, with an invite code, small limits and one running copy | Scan reading needs minutes and a real program, which the free plans of Netlify and Vercel do not fit well |
| D72 | 2026-12-31 | Uploaded tenders are ranked after the chair settles each price. Replaces D59 | The first person to reach the prices could not tell what to do next. Code compares and quotes the rule; the chair decides |
| D73 | 2026-12-31 | The Google address is the only website. The Netlify demo is retired | One address to share, with the sample tenders and uploads together. The cost: everything now depends on the Google account and its limits |
| D74 | 2026-12-31 | The online version uses 4 processors and reads 4 scanned pages at once | Three times faster than one. Eight would halve the wait again, but also halve the free visits each month |
| D75 | 2026-12-31 | After listing the criteria, the AI reads its own list once more and unticks repeats and clauses that no bid can show. They stay visible with the reason | A long list hides the rules that matter. The risk is that a real rule gets unticked, so a person still sees every entry and can tick it again |
| D76 | 2026-12-31 | For past works of a minimum size, the AI copies the sizes and code compares them with the tender's alternatives. If the two disagree, a person decides | The AI once failed a bidder whose single large work was enough. Comparing numbers is a job for code |
