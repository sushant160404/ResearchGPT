# ResearchGPT – AI Research Paper Assistant (RAG)

Next.js client + Express API + MongoDB. Upload PDFs → page-aware extraction → chunking → embeddings → retrieval → cited answers.

## What's implemented (MVP + multi-paper compare)
- Register / login (bcrypt, JWT in an HTTP-only cookie), per-user workspaces
- PDF upload with signature/size validation, page-by-page extraction, header/footer stripping, low-text (scanned) detection
- Background ingestion with `processing / ready / failed` status; chunking (~450 words, 70 overlap, never crossing pages)
- Embeddings (Gemini or OpenAI) with model + dimension stored per chunk
- Retrieval: local cosine (default, any MongoDB) or Atlas `$vectorSearch`; always filtered by owner and selected papers
- Cited Q&A: the model cites `[S#]` tags; the server resolves them to real paper + page; citations open the PDF at that page
- Structured summaries with page references ("Not specified in the paper" when absent)
- Multi-paper comparison table with comparability caveats
- Conversations/messages persisted (retrieved chunk IDs, model, feedback endpoint)
- Delete paper = delete file + chunks + embeddings

Not yet built (roadmap phases 6+ in the guide): literature-review generator, related-paper discovery, OCR, BullMQ queue, exports, evaluation harness.

## Run it
```bash
# 1. MongoDB: local `mongod`, or an Atlas URI
cd server && cp .env.example .env     # fill LLM_API_KEY, EMBEDDING_API_KEY, JWT_SECRET
npm install && npm run dev            # http://localhost:5000

cd ../client && cp .env.example .env.local
npm install && npm run dev            # http://localhost:3000
```
Free keys: Groq (console.groq.com) for `LLM_API_KEY`, Google AI Studio for a Gemini `EMBEDDING_API_KEY`.
Check provider docs for current model names; change `LLM_MODEL` / `EMBEDDING_MODEL` in `.env` if they've changed. **Don't change the embedding model/dimension after indexing without re-embedding.**

## Atlas Vector Search (optional, set `VECTOR_SEARCH=atlas`)
Create an index named `paper_chunks_vector` on the `chunks` collection:
```json
{ "fields": [
  { "type": "vector", "path": "embedding", "numDimensions": 768, "similarity": "cosine" },
  { "type": "filter", "path": "ownerId" },
  { "type": "filter", "path": "paperId" },
  { "type": "filter", "path": "workspaceId" }
] }
```
`numDimensions` must equal `EMBEDDING_DIM`.

## Notes
- PDFs are stored on local disk (`server/uploads`) and served only through an authenticated endpoint. Swap `services/ingest.ts` + the file routes for S3/Cloudinary for production.
- In production set `NODE_ENV=production`, a strong `JWT_SECRET`, HTTPS, and `CLIENT_ORIGIN` to your real frontend origin (cookies are `secure`, `SameSite=Lax`; host client and API on the same site).
- Only upload papers you're authorized to process. Generated summaries and answers are drafts: verify against the cited pages.
