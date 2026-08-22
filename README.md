# SaasBot — Multi-Tenant SaaS RAG Chatbot

Clients upload their business documents and get an embeddable chat widget that answers
questions **only** from those documents. You manage clients, documents, and billing from
an admin dashboard.

## Stack

- Next.js (App Router) + TypeScript + Tailwind CSS
- Supabase: Postgres + pgvector, Auth, Storage
- Google `gemini-embedding-001` for embeddings (free tier, truncated to 1536 dims)
- Anthropic Claude (`claude-sonnet-4-6`) for responses, streamed token-by-token
- LangChain `RecursiveCharacterTextSplitter` for chunking

## Setup

1. **Supabase project** — create one at [supabase.com](https://supabase.com), then run the
   migration in the SQL editor (or via CLI): [`supabase/migrations/001_initial.sql`](supabase/migrations/001_initial.sql).
   It creates all tables, enables pgvector + RLS, creates the private `documents`
   storage bucket, and the `match_chunks` RPC.

2. **Env vars** — copy `.env.local.example` to `.env.local` and fill in:
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
     (Supabase → Project Settings → API)
   - `GOOGLE_API_KEY` ([aistudio.google.com/apikey](https://aistudio.google.com/apikey) — free)
   - `ANTHROPIC_API_KEY`
   - `NEXT_PUBLIC_APP_URL` (e.g. `http://localhost:3000`)

3. **Auth** — sign up at `/signup`. First account = admin. Disable email confirmation in
   Supabase Auth settings for instant access, or confirm via email.

4. **Run**:

```bash
npm install
npm run dev
```

## Usage

1. `/dashboard` → Add Client (name, email, bot name, greeting, color, plan)
2. Upload documents (PDF / DOCX / TXT / MD, max 10MB) on the client's Documents page.
   Status goes `pending → processing → ready`.
3. Copy the embed snippet from the client's Widget page:

```html
<script src="https://yourapp.com/embed.js" data-client-id="CLIENT_UUID" defer></script>
```

4. Paste it into any website — a chat bubble appears bottom-right.

## Architecture

```
app/api/ingest/       POST multipart upload → parse → chunk → embed → pgvector
app/api/chat/         POST public RAG endpoint, streams SSE deltas
app/api/widget-config/[clientId]/  GET public bot config for the widget
app/widget/[clientId]/             Standalone chat page (iframed by embed.js)
public/embed.js       Vanilla JS bubble + iframe loader clients paste on their site
lib/rag/              ingest.ts, retrieval.ts, chunker.ts — the RAG pipeline
lib/llm/claude.ts     Claude streaming wrapper
supabase/migrations/  Full DB schema + match_chunks RPC
```

### Tenant isolation

Every vector query goes through the `match_chunks` RPC which filters by `client_id`.
Chunks from one client are never reachable from another client's widget.

### Notes

- Ingestion runs inline after upload (fine for MVP; move to a background queue when
  documents get large enough to hit serverless timeouts).
- Billing is not implemented yet (plan field exists; wire up Razorpay later).
