# 6. Architecture

```mermaid
flowchart TB
    CFG[Tender rules<br/>YAML] --> GEN[Generator]
    GEN --> PDF[Synthetic PDFs]
    GEN --> GOLD[Golden labels]
    subgraph Pipeline [Evaluation pipeline, Python]
        ING[Ingest] --> OCR[OCR] --> CLS[Classify] --> EXT[Extract] --> RUL[Apply rules] --> CONF[Confidence] --> SAFE[Safety checks]
    end
    PDF --> ING
    CFG --> RUL
    ADP[Model adapter<br/>replay, Claude, open model] --> CLS
    ADP --> EXT
    SAFE --> RES[Results JSON]
    RES --> EVAL[Evaluation harness]
    GOLD --> EVAL
    EVAL --> MET[Metrics JSON]
    RES --> APP[Web app]
    PDF --> APP
    MET --> APP
```

The golden labels connect only to the evaluation harness. A test enforces this.

## Stages

| Stage | Input → output | Uses a model? |
| --- | --- | --- |
| Ingest | PDFs → page list and file details | No |
| OCR | Page image → words, boxes, quality score | No (Tesseract) |
| Classify | Page text → document type | Yes; keywords in the baseline |
| Extract | Page text → values with quoted source text | Yes; patterns in the baseline |
| Ground | Quoted text → matched to words on the page, or discarded | No |
| Apply rules | Values and YAML → result with steps | No, except "is this similar work?" |
| Confidence | Signals → status | No |
| Safety | Text and bidder details → warnings | No. Hidden text is found by comparing the PDF text layer with what is visible |

## Model or code

| Model | Code |
| --- | --- |
| Read varied layouts and wording | Convert lakh, crore and words to numbers |
| Translate Hindi evidence | Averages, limits, dates, quantities |
| Suggest whether an order is similar work | Ranking and preferences |
| Draft clarification wording | Decide what may be clarified |

## Model adapter

One interface: given page text and a schema, return typed values with quotes. Settings choose `replay`, `anthropic` or `openai_compatible`. Nothing else in the pipeline knows which is in use.

## What the hosted app can and cannot do

It serves files prepared in advance and has no server-side logic, so nobody can upload a document to it. Three consequences:

1. **Replies to clarifications** are evaluated in advance by the real pipeline and stored as a second version of the result.
2. **Sealed prices** sit in one file per bidder, loaded only when opened. In a demo this shows the behaviour but is not security: someone could request the file directly. A real product would keep prices encrypted on the server.
3. **The audit log** lives in the browser, so it is append-only in the app but not tamper-proof. A real product would store it on a server with restricted access.

## Deployment options for a real customer

| Option | Suits | Trade-off |
| --- | --- | --- |
| Cloud region in India | Most departments | Needs the buyer's approval for cloud use |
| On the buyer's servers | Large PSUs | Slower updates |
| Isolated network, open model | Sensitive buyers | Lower model quality is possible; must be measured |

## Logged

Provider, model, configuration version, date, input file fingerprints, each finding and each human action. No keys and no document text in application logs.

## Uploading your own tender (local only)

`pipeline/upload/` is a separate program that runs on one computer. It serves the same built app and adds the upload functions.

| Part | Job |
| --- | --- |
| `files.py` | Unpacks zips safely, sorts files by bidder, reads PDF, Word and Excel, recovers a shared form, finds quotes on the page |
| `reader.py` | The three questions to the AI (scoring, criteria, findings) and the checks on its answers |
| `work.py` | Background steps, costs, decisions and the rules on who may see prices |
| `choices.py` | The three choices of AI: OpenAI, an open model at a hosting company, or a local model through Ollama |
| `prices.py` | Finds the totals in opened price files and compares them, without AI |
| `store.py` | One private folder per tender in `%LOCALAPPDATA%/bidvalens/uploads`; refuses a folder inside the repository |
| `server.py` | Web server on 127.0.0.1. Rejects other host names, and changes not made by the app |

The AI is given whole documents, not search results (no RAG), because "missing" can only be said after reading everything. Text longer than a model can read at once is split and the answers combined.

Limits: price information inside a main proposal is not detected, private files are recognised by name only, and prices of uploaded tenders are ranked only after the chair settles each one. Preferences for small or local firms are not worked out for them.
