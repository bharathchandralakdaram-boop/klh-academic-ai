# KLH Academic AI
GENesis AI 1.0 Hackathon | Academic Rules Assistant

A document-grounded retrieval-augmented generation portal for the Y25 B.Tech. Artificial Intelligence and Data Science regulations. **The supplied PDF is the only facts source.** The project includes the original PDF, a generated index, a responsive browser interface, a configurable LLM adapter, an optional local server, and automated retrieval checks.

## Quick start (Windows / macOS / Linux)

1. Unzip the project into a new folder. Install Python 3.10+ if needed.
2. In a terminal opened inside the project folder, run:

   Windows PowerShell:
   ```powershell
   py serve.py
   ```

   macOS/Linux:
   ```bash
   python3 serve.py
   ```

3. Open **http://localhost:8000** in Chrome or Edge. No dependencies or account are required for the prebuilt evidence mode.
4. To enable real LLM answers: click **Model settings**, select **Google Gemini API** or **OpenAI API**, enter your own API key and a model name, then click Save settings. Use a model available to your key. Defaults are editable. Ask a question to verify. Questions and retrieved passages are sent to the configured provider. Provider charges and usage limits may apply. The key is not persisted by the app (stored only in tab memory).

> Do not publish or commit an API key. Evidence mode is not an LLM: it displays the actual retrieved passages and lets the user verify page references. The hackathon's LLM requirement is fulfilled only when a configured LLM responds successfully.

### Demo without a cloud API key (local Ollama)

Install Ollama on your machine and pull a suitable instruction-capable model (e.g., `qwen2.5:7b`, provided your machine has adequate memory). Start Ollama and then the server.

Windows PowerShell:
```powershell
ollama pull qwen2.5:7b
$env:LLM_PROVIDER="ollama"
$env:LLM_MODEL="qwen2.5:7b"
py serve.py
```
macOS/Linux:
```bash
ollama pull qwen2.5:7b
LLM_PROVIDER=ollama LLM_MODEL=qwen2.5:7b python3 serve.py
```
Open http://localhost:8000, then Model settings → Local server / Ollama → Save settings. Generation runs on your machine and no cloud key is needed.

### More secure server-side API key option

When running on localhost, configure the key as an environment variable instead of the browser:

Windows PowerShell:
```powershell
$env:LLM_PROVIDER="gemini"
$env:GEMINI_API_KEY="YOUR_KEY"
$env:LLM_MODEL="gemini-2.5-flash"
py serve.py
```

Use `LLM_PROVIDER=openai`, `OPENAI_API_KEY` and an available model for OpenAI. On macOS/Linux use `export NAME=value`. Select **Local server / Ollama** in the web portal to use the server regardless of its configured provider. The local server binds to 127.0.0.1; do not expose this unauthenticated proxy publicly.

## Live hackathon demo

1. Open the portal; confirm 28 pages and 108 passages.
2. Connect your LLM before presenting. Ask the medical-attendance scenario or the grade-table question to demonstrate real retrieval and generation.
3. Click any citation: the source text/table, section, printed page and PDF viewer page appear. Open the original PDF directly at that page.
4. Open **Test queries → Run all 10**. All ten official prompts are sent through the same retrieval/generation pipeline, not a lookup of answers. Run sequentially to respect provider limits. The runner measures required source-page coverage; generated answers need human review.
5. Ask an unseen question and an unrelated question. The latter should return the document-only unavailable message.

## Architecture

```text
PDF
  ↓ PyMuPDF layout text + pdfplumber multi-column tables
  ↓ reviewed raster-table transcription, verified against PDF
  ↓ section/page chunks (~235 words, up to 45-word block overlap)
  ↓ JSON searchable index with metadata
Question → BM25 + TF-IDF character-trigram similarity (hybrid lexical)
         → query-clause retrieval + adjacent same-section passages
         → up to 9 source chunks with IDs
         → LLM with document-only prompt
         → JSON points with source IDs
         → validate IDs and render citations / abstain
```

The index stays in browser memory, with BM25 term frequencies/IDF and character trigram TF-IDF vectors computed automatically at startup. No FAISS or embedding download is needed for a short, technical document; this is a hybrid **lexical** index, not dense semantic retrieval. Normalization handles spelling variants and common academic terms. There is no query-to-answer mapping.

### Re-index the original document

```bash
python -m pip install -r requirements.txt
python tools/ingest.py
```

The supplied PDF has 28 physical pages printed as pages 2–29, so viewer pages and printed pages differ by one. The script finds headings from the PDF's formatting, chunks layout blocks, extracts 3 multi-column text tables and includes 3 **literal, visually verified transcriptions** of image-only tables from the source (degree title matrix; absolute and relative grading). The original document hash gates this table manifest; if the PDF changes, review the raster tables and update their transcription and hash before indexing. Transcribed table rows are knowledge-source data, not answers. PDF text may have unusual line breaks or hyphenation; the PDF viewer is the authority.

### Programmatic verification

Install Node.js 18+ and run:
```bash
node tests/evaluate.mjs
```

The tests verify required evidence phrases and page coverage for all 10 official queries, one paraphrased unseen question, three obvious out-of-scope questions, and invalid-citation rejection. The near-domain missing-rule case requires real model review. The standalone browser test runner checks page coverage only. These tests do **not** establish that a live model answered accurately; run with your own model and assess all generated answers.

## Project files

| File | Purpose |
|---|---|
| `dist/index.html`, `styles.css`, `app.mjs` | Web portal and interactive UI |
| `dist/retrieval.mjs` | Search ranking, prompt construction and citation validation |
| `dist/index.json` | Generated passages, section names and both page numbers |
| `dist/KLH_Document.pdf` | Original source PDF |
| `dist/questions.json` | Official test prompts and expected evidence pages only |
| `tools/ingest.py` | Layout-aware ingestion |
| `tools/image_tables.json` | Source data transcribed from raster tables |
| `tools/source.sha256` | Source-integrity check |
| `serve.py` | Standard-library localhost server + optional model proxy |
| `tests/` | Evidence coverage and citation tests |
| `docs/Design_Note.pdf` | One-page design note |
| `docs/retrieval-test-results.txt` | Actual test run output |

## Limitations and responsible use

- A live API key or locally available model is required for synthesized answers. The external model path is implemented but was not live-tested because no credentials or weights were available.
- Retrieval thresholds are heuristic; a near-domain question may retrieve related but insufficient passages. The model is instructed to abstain, and source IDs are checked, but citation validity does not prove a model's factual claims. Review citations before relying on policy advice.
- A source citation displays the exact extracted chunk and PDF page; image-table text was visually verified rather than pretending OCR was accurate. There are no web lookups or outside academic facts.
- The indexed version is limited to the supplied Y25 document and should not be taken as a newer or universal regulation.
