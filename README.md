# Product Knowledge Assistant

A Node.js + Express backend that turns a product catalogue (Excel) into a
knowledge base and answers plain-English questions about those products,
using retrieval augmented generation (RAG). If a question is about a product
that exists in the sheet, the answer comes from the sheet. If it's about
something not in the sheet, the backend says so — it never invents an answer.

## Stack

- Node.js + Express (plain JS, no TypeScript)
- Embedding provider: **Google Gemini (`gemini-embedding-001`)**
- Chat provider: **Groq (`openai/gpt-oss-20b`)**
- Storage: plain JSON file (`data/knowledge-base.json`), no external vector DB

## Setup

```bash
npm install
```

Copy `.env.example` to `.env` and fill in your keys:

```bash
cp .env.example .env
```

```
PORT=3000
GEMINI_API_KEY=your_key_here
GROQ_API_KEY=your_key_here
SIMILARITY_THRESHOLD=0.62
DEBUG=true
```

- Get a free Gemini key at https://aistudio.google.com/apikey
- Get a free Groq key at https://console.groq.com/keys

Place your Excel file at `data/products.xlsx`. The sheet must be named
`Products`.

## Running

**1. Build the knowledge base (run once, or whenever the sheet changes):**

```bash
npm run ingest
```

This reads the Excel file, cleans and normalizes each row, removes
duplicates, builds a short text description per product, calls the Gemini
embedding API for each one, and saves everything to
`data/knowledge-base.json`. This file is committed to the repo, so the
server works immediately after `npm install` without re-running ingestion.

**2. Start the server:**

```bash
npm run start
```

**3. Ask a question:**

```bash
curl -X POST http://localhost:3000/ask \
  -H "Content-Type: application/json" \
  -d "{\"question\": \"How much is the Anker PowerCore 10000mAh?\"}"
```

**Optional: interactive terminal chat**, instead of curl —

```bash
npm run chat
```

Type a question, press Enter, get a formatted answer directly in the
terminal. Type `exit` to quit.

## How it works (RAG pipeline)

1. **Ingest** (`npm run ingest`, separate from serving):
   - Parse `products.xlsx` with SheetJS.
   - Normalize each row into a clean, typed object (numbers as numbers,
     strings trimmed, price fields resolved).
   - Skip duplicate rows (by Product ID), logging what was skipped.
   - Build a short text blurb per product (name, brand, category,
     description, color).
   - Call the Gemini embedding API for each blurb.
   - Save `{ product fields..., embeddingText, vector }[]` to
     `data/knowledge-base.json`.

2. **Serve** (`POST /ask`):
   - Validate the request body; reject empty/non-string questions with 400.
   - Embed the incoming question with the same embedding model.
   - Compute cosine similarity against every stored product vector.
   - Take the top 3 matches.
   - **If the best score is below the similarity threshold, return the
     not-available response immediately. The chat model is never called.**
   - Otherwise, send only the matched products (never the whole catalogue)
     plus the question to the Groq chat model, with a system prompt that
     instructs it to answer only from the supplied data and say so plainly
     if the data doesn't answer the question.
   - As an extra safety net, if the chat model's own answer indicates it
     doesn't have the information (e.g. right brand, wrong variant), the
     response's `found` flag is corrected to `false` even though retrieval
     found something above the threshold. This matters because a question
     can be similar in wording to a real product (say, right brand, wrong
     capacity) without actually being answerable from it.

## Why RAG, not fine-tuning

Fine-tuning teaches a model tone and format, not facts, and cannot reliably
say "I don't know." RAG keeps the model grounded to only the data retrieved
for that specific request, which is what makes a trustworthy "not available"
response possible.

## Similarity threshold: how it was chosen

Threshold was **not guessed** — it was tuned against real questions from the
test list in the brief, using Gemini's `gemini-embedding-001` vectors and
cosine similarity. A debug flag (`DEBUG=true`) prints each match's score to
the console (and to the response body) for exactly this kind of tuning.

Scores observed on this catalogue (30 unique products):

| Question | Type | Top score | Product |
|---|---|---|---|
| "How much is the Anker PowerCore 10000mAh?" | Real match | 0.8381 | Anker PowerCore 10000mAh Power Bank |
| "How much is the Anker PowerCore 20000mAh?" | Right brand, no such variant | 0.7345 | Anker PowerCore 10000mAh (wrong capacity) |
| "Do you have any Baseus products?" | Real match | 0.6868 | Baseus 65W GaN Charger |
| "powerbnk anker 20000" (misspelled) | Right brand, no such variant | 0.7162 | Ugreen 20000mAh (wrong brand) |
| "Baseus Bowie D99" | Trap: real brand, fake model | 0.6278 | Baseus 65W GaN Charger |
| "Xiaomi Watch S4" | Trap: real brand, fake model | 0.6815 | Xiaomi Redmi Buds (wrong category) |
| "How much is the iPhone 17 Pro Max?" | No match | 0.5676 | Remax Lightning Cable |
| "Do you sell washing machines?" | No match | 0.5065 | Samsung USB-C Charger |
| "What is your return policy?" | No product in question | 0.5067 | OnePlus Buds |
| "Do you have fresh milk?" | No match | 0.5024 | Samsung USB-C Charger |
| "I am looking for a gaming laptop" | No match | 0.5256 | Sony Headphone |

**Threshold set to 0.62.** This sits above the highest clearly-irrelevant
score (~0.57) and below/around the "trap" brand-only matches (0.63–0.72),
which is intentional: the threshold alone cannot fully separate a real
product from a same-brand-different-model trap, because both share
vocabulary. That separation is handled by the **second layer** — the chat
model, which is explicitly instructed to refuse rather than guess, and whose
answer is checked before the response is returned (see "How it works"
above). Both layers were tested together against all the tricky cases in the
brief (misspellings, brand-only traps, no-product questions) and all passed.

## Data problems found in the spreadsheet, and how each was handled

The Excel file has 31 rows. Found and handled:

- **1 duplicate Product ID** (`P-1017`, "Ugreen 20000mAh Power Bank 22.5W")
  — kept the first occurrence, skipped the second, logged during ingestion.
- **1 blank price** (row 31) — becomes `null` rather than `0` or a crash;
  `effectivePrice` falls back to `null` too if both price fields are blank.
- **Prices stored as text with currency symbols/words/stray spaces**, e.g.
  `"৳4,990"`, `"2,999 Taka"`, `" 950 "`, `"1200 tk"` — all stripped to plain
  numbers with a regex that removes everything except digits, `.`, and `-`.
- **Stray whitespace** in a product name (`" Baseus 65W GaN Charger "`) —
  trimmed.
- **Inconsistent capitalization** in Brand and Category, e.g. `"baseus"` vs
  `"Baseus"`, `"EARBUDS"` vs `"Earbuds"` vs `"earbuds"` — normalized to
  title case so the same brand/category doesn't appear as multiple distinct
  values.
- **Sale Price vs Product Price** — where a Sale Price exists, it's treated
  as the effective (actually-paid) price; otherwise Product Price is used.

These were found using a small scanner script (`src/scan-data-quality.js`),
not by manual inspection, so the list above reflects what's actually in the
file rather than a guess.

## Project structure

```
src/
  main.js                    Express app entry point
  ask/
    ask.controller.js        POST /ask route + request validation
    ask.service.js            Orchestrates embed -> retrieve -> threshold -> chat
    similarity.js              Cosine similarity + knowledge base loading
    chat-client.js             Groq chat API client + grounding system prompt
  ingest/
    ingest.js                  Ingestion entry point (npm run ingest)
    excel-reader.js             Excel parsing + row normalization
    dedupe.js                    Duplicate removal + embedding text builder
    embedding-client.js          Gemini embedding API client
  chat-cli.js                 Optional interactive terminal chat
  scan-data-quality.js        Utility script used to find the issues above
data/
  products.xlsx               Input spreadsheet
  knowledge-base.json         Built knowledge base (committed)
```

## Known limitations / what I'd improve with more time

- The threshold (0.62) was tuned on this specific 30-product catalogue with
  Gemini embeddings; it would need re-validation if the catalogue grows
  significantly or the embedding model changes.
- The "does this answer sound like a refusal" check in `ask.service.js`
  uses a regex over the chat model's English output. It works well with the
  current system prompt and model, but a differently-phrased refusal could
  slip through; a more robust approach would have the chat model return
  structured JSON with an explicit `answered: true/false` field.
- No caching of repeated identical questions yet (mentioned as a bonus in
  the brief).
- No incremental re-embedding — every `npm run ingest` re-embeds the whole
  catalogue. Fine at 30 products, would need row-level change detection at
  larger scale.
- No automated tests yet for the similarity/threshold logic.

## Assumptions

- Duplicate rows are identified by Product ID; the first occurrence is
  kept.
- Brand and Category values are normalized to title case for consistency,
  since the sheet had mixed casing for the same values.