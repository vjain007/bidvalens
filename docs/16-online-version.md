# The free online version

Invited people can upload a small tender on a website and have it checked. It is the same program as on your own computer, with limits. It is built for Google Cloud Run, a service that runs a program only while somebody uses it.

**Status:** online since 31 December 2026, in Mumbai: https://bidvalens-879321992143.asia-south1.run.app. A test with 5 bids and 29 scanned pages takes about 80 seconds to read there. The AI steps have been run with the real model on a computer, not yet on this address.

## Limits

| What | Limit | Why |
|---|---|---|
| Scanned pages in one tender | 100 | About 5 to 10 seconds each. Four are read at once |
| Pages in one tender | 400 | Memory and waiting time |
| Bidders | 5, one tender at a time | Keeps the AI cost of a run at a few cents |
| One upload | 30 MB | Google refuses anything over 32 MB |
| One tender, unpacked | 40 MB | Files are kept in memory |
| Visitors with an open space | 10 | 10 x 40 MB fits in the 2 GB we use |
| How long files stay | 24 hours at most | Privacy. Less if Google stops the unused program |
| AI money for all visitors together | $1 a day, $0.25 a step | A step reserves its whole limit before it starts |

The day's spending is counted in memory, so it starts again at zero if Google restarts the program. **Also set a monthly limit in the OpenAI account.** That is the limit that cannot be passed.

## Who sees what

- Nobody can upload without the invite code. Ten wrong codes from everyone together lock the door for ten minutes.
- Each visitor gets a private space, opened by a secret cookie that page scripts cannot read. A new browser is a new visitor.
- The program sends no email and writes no file names to its log. Google's own request log does record page addresses, and these include the names of uploaded files.
- Visitors are told to use sample documents only.

## Sample files

Invited visitors get a download button for each of `private/sample-tender.zip` and `private/sample-bookshelves.zip` that exists. The files are not in this repository. Building the container needs both.

## Putting it online

Run on 31 December 2026 with `gcloud` 596.

1. Create a Google Cloud account and a project. This needs a payment card. Set a budget alert of $1: it warns you, but does not stop charges.
2. Install the `gcloud` program and run `gcloud auth login`.
3. In Google Cloud, open Secret Manager and add two secrets: `invite-code` (10 characters or more) and `openai-key`. Make a service account named `bidvalens-app` and let it read these two secrets, and nothing else.
4. Build the screens: `npm run build` in `app/`.
5. In the main folder, as one line:

```
gcloud run deploy bidvalens --source . --region asia-south1 --allow-unauthenticated --service-account bidvalens-app@PROJECT.iam.gserviceaccount.com --min-instances 0 --max-instances 1 --cpu 4 --memory 4Gi --no-cpu-throttling --timeout 300 --set-env-vars "MODEL_PROVIDER=openai_compatible,OPENAI_COMPATIBLE_BASE_URL=https://api.openai.com/v1,OPENAI_COMPATIBLE_MODEL=gpt-6-luna,AI_DAILY_LIMIT=1,READERS=4" --set-secrets "INVITE_CODE=invite-code:latest,OPENAI_COMPATIBLE_API_KEY=openai-key:latest"
```

`READERS` is how many scanned pages are read at once: one for each processor. Reading the 29 test scans took 239 seconds with 1, 150 with 2, 77 with 4 and 39 with 8. The reading itself costs about the same each time, but the time people spend on the pages costs more with more processors.

`--max-instances 1` is needed, because a visitor's files are held by one running copy. `--no-cpu-throttling` is needed, because scans are read after the page has had its answer.

To switch it off: `gcloud run services delete bidvalens --region asia-south1`.

## Cost

Google's free amounts each month, read on 31 December 2026: 240,000 processor-seconds and 450,000 GB-seconds of memory, about 16 hours of running at this size, or some 28 visits of 20 minutes, because Google may keep the program on for 15 minutes after each; 2,500 build minutes; 0.5 GB of package storage, then about $0.10 per GB; 6 secrets. Delete old packages now and then to stay under the storage amount. The AI is paid separately.
