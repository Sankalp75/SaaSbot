# AGENT PROMPT — Multi-Tenant SaaS RAG Chatbot

> Paste this entire prompt into Claude Code, Cursor, Windsurf, or any agentic coding tool.
> The agent will build the full system top-to-bottom without you writing a single line.

---

## MISSION

Build a production-ready, multi-tenant SaaS chatbot platform with a full RAG (Retrieval-Augmented Generation) pipeline.

- **Clients** pay for access, upload their business documents, and get an embeddable chat widget for their website.
- **Each client** gets an isolated knowledge base scoped to their documents only.
- **End users** on the client's website chat with a bot that only knows what the client's documents contain.
- **You (the operator)** manage client onboarding, document ingestion, and billing from an admin dashboard.

---

## TECH STACK — USE EXACTLY THIS

| Layer | Tech |
|---|---|
| Frontend (Dashboard + Widget) | Next.js 14 App Router, TypeScript, Tailwind CSS |
| Backend API | Next.js API Routes (same repo, monorepo) |
| Auth | Supabase Auth (JWT) |
| Database | Supabase PostgreSQL |
| Vector Store | Supabase pgvector (no extra service needed) |
| File Storage | Supabase Storage |
| Embeddings | OpenAI `text-embedding-3-small` |
| LLM | Anthropic Claude (`claude-sonnet-4-6` via API) |
| Document Parsing | LangChain document loaders (PDF, DOCX, TXT) |
| Text Chunking | LangChain RecursiveCharacterTextSplitter |
| Payments (stub) | Razorpay (India-first; stub the webhook, implement fully later) |
| Deployment Target | Vercel |

---

## REPO STRUCTURE — BUILD THIS EXACTLY

```
/
├── app/
│   ├── (auth)/
│   │   ├── login/page.tsx
│   │   └── signup/page.tsx
│   ├── (dashboard)/
│   │   ├── layout.tsx
│   │   ├── page.tsx                    # Overview: clients, bots, usage
│   │   ├── clients/
│   │   │   ├── page.tsx               # List all clients
│   │   │   ├── new/page.tsx           # Onboard new client
│   │   │   └── [clientId]/
│   │   │       ├── page.tsx           # Client detail
│   │   │       ├── documents/page.tsx # Upload + manage docs
│   │   │       └── widget/page.tsx    # Get embed code
│   │   └── settings/page.tsx
│   ├── api/
│   │   ├── ingest/route.ts            # POST: process uploaded doc into vectors
│   │   ├── chat/route.ts              # POST: RAG query endpoint (called by widget)
│   │   ├── clients/route.ts           # CRUD for clients
│   │   └── widget-config/[clientId]/route.ts  # GET: public widget config
│   └── widget/
│       └── [clientId]/page.tsx        # Standalone chat page (iframed OR as widget)
├── components/
│   ├── dashboard/
│   │   ├── Sidebar.tsx
│   │   ├── ClientCard.tsx
│   │   └── DocumentList.tsx
│   ├── widget/
│   │   ├── ChatWindow.tsx
│   │   ├── ChatMessage.tsx
│   │   ├── ChatInput.tsx
│   │   └── TypingIndicator.tsx
│   └── ui/                            # shadcn/ui components
├── lib/
│   ├── supabase/
│   │   ├── client.ts                  # Browser client
│   │   ├── server.ts                  # Server client (RSC)
│   │   └── admin.ts                   # Service role client (for ingest)
│   ├── rag/
│   │   ├── ingest.ts                  # Full ingestion pipeline
│   │   ├── retrieval.ts               # Vector search + context assembly
│   │   └── chunker.ts                 # Chunking config
│   ├── llm/
│   │   └── claude.ts                  # Claude API wrapper with streaming
│   └── utils.ts
├── public/
│   └── embed.js                       # The ~50-line JS snippet clients paste on their site
├── supabase/
│   └── migrations/
│       └── 001_initial.sql            # Full DB schema
├── .env.local.example
└── README.md
```

---

## DATABASE SCHEMA — `supabase/migrations/001_initial.sql`

Build this schema first before writing any application code.

```sql
-- Enable pgvector
CREATE EXTENSION IF NOT EXISTS vector;

-- Clients table (each paying customer)
CREATE TABLE clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  api_key TEXT NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(32), 'hex'),
  bot_name TEXT NOT NULL DEFAULT 'Assistant',
  bot_greeting TEXT NOT NULL DEFAULT 'Hi! How can I help you today?',
  primary_color TEXT NOT NULL DEFAULT '#6366f1',
  plan TEXT NOT NULL DEFAULT 'starter' CHECK (plan IN ('starter', 'pro', 'enterprise')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Documents uploaded per client
CREATE TABLE documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_type TEXT NOT NULL,
  file_size INTEGER NOT NULL,
  storage_path TEXT NOT NULL,
  chunk_count INTEGER DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'ready', 'error')),
  error_message TEXT,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Vector chunks (the RAG knowledge base)
CREATE TABLE document_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  metadata JSONB DEFAULT '{}',
  embedding vector(1536),  -- OpenAI text-embedding-3-small dimension
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for fast cosine similarity search
CREATE INDEX ON document_chunks 
USING ivfflat (embedding vector_cosine_ops)
WITH (lists = 100);

-- Chat sessions (optional but good for analytics)
CREATE TABLE chat_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  session_token TEXT NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(16), 'hex'),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  message_count INTEGER NOT NULL DEFAULT 0
);

-- Chat messages log
CREATE TABLE chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
  client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  tokens_used INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Supabase Storage bucket (run this too)
-- INSERT INTO storage.buckets (id, name, public) VALUES ('documents', 'documents', false);

-- RLS: only authenticated admin can read clients/documents
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
```

---

## CORE MODULES — BUILD IN THIS ORDER

### 1. Environment Setup

Create `.env.local.example`:
```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
OPENAI_API_KEY=
ANTHROPIC_API_KEY=
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

---

### 2. RAG Ingestion Pipeline — `lib/rag/ingest.ts`

This is the most critical module. Build it to:

1. Accept a `documentId` and `clientId`
2. Fetch the file from Supabase Storage using service role key
3. Parse it based on file type:
   - `.pdf` → use `pdf-parse` npm package
   - `.docx` → use `mammoth` npm package  
   - `.txt` / `.md` → read as plain text
4. Chunk the text using `RecursiveCharacterTextSplitter` with:
   - `chunkSize: 800`
   - `chunkOverlap: 150`
   - `separators: ['\n\n', '\n', '. ', ' ', '']`
5. For each chunk, call OpenAI embeddings API (`text-embedding-3-small`)
   - Batch in groups of 100 to avoid rate limits
6. Upsert all chunks into `document_chunks` table with `client_id`, `document_id`, `content`, `embedding`
7. Update `documents.status` to `'ready'` and set `chunk_count`
8. On any error: update status to `'error'`, set `error_message`

```typescript
// Signature
export async function ingestDocument(documentId: string, clientId: string): Promise<void>
```

---

### 3. RAG Retrieval — `lib/rag/retrieval.ts`

```typescript
export async function retrieveContext(
  query: string,
  clientId: string,
  topK: number = 5
): Promise<{ content: string; metadata: Record<string, unknown> }[]>
```

Implementation:
1. Embed the query using OpenAI `text-embedding-3-small`
2. Run cosine similarity search using Supabase RPC:
```sql
-- Create this RPC function in Supabase:
CREATE OR REPLACE FUNCTION match_chunks(
  query_embedding vector(1536),
  match_client_id UUID,
  match_threshold FLOAT DEFAULT 0.7,
  match_count INT DEFAULT 5
)
RETURNS TABLE (id UUID, content TEXT, metadata JSONB, similarity FLOAT)
LANGUAGE SQL STABLE AS $$
  SELECT id, content, metadata, 1 - (embedding <=> query_embedding) AS similarity
  FROM document_chunks
  WHERE client_id = match_client_id
    AND 1 - (embedding <=> query_embedding) > match_threshold
  ORDER BY embedding <=> query_embedding
  LIMIT match_count;
$$;
```
3. Return top-K chunks above 0.7 similarity threshold
4. If nothing found above threshold, return empty array (bot will say it doesn't know)

---

### 4. Claude LLM Wrapper — `lib/llm/claude.ts`

```typescript
export async function* streamChatResponse(
  userMessage: string,
  context: string[],
  chatHistory: { role: 'user' | 'assistant'; content: string }[],
  clientConfig: { botName: string }
): AsyncGenerator<string>
```

System prompt template to use:
```
You are ${botName}, an AI assistant for this business.
Answer questions based ONLY on the context provided below.
If the answer is not in the context, say: "I don't have information about that. Please contact us directly."
Do not make up information. Be concise, helpful, and professional.
Keep answers under 150 words unless the question requires detail.

CONTEXT:
${context.join('\n\n---\n\n')}
```

Use the Anthropic SDK with `stream: true`. Yield text deltas for real-time streaming.

---

### 5. Chat API — `app/api/chat/route.ts`

`POST /api/chat`

Request body:
```json
{
  "clientId": "uuid",
  "sessionId": "string | null",
  "message": "string",
  "history": [{ "role": "user|assistant", "content": "string" }]
}
```

Steps:
1. Validate `clientId` exists and is active (check against `clients` table using service role — no auth needed here, this is a public endpoint)
2. Validate `api_key` from request header OR `clientId` lookup
3. Call `retrieveContext(message, clientId)`
4. If no context found → return: `{ answer: "I don't have information about that. Please contact us directly." }`
5. Else → call `streamChatResponse(...)` and stream back using `ReadableStream` + `TransformStream`
6. Log message to `chat_messages` table (fire and forget, don't block response)

**This endpoint must support streaming** — use `new Response(stream, { headers: { 'Content-Type': 'text/event-stream' } })`

---

### 6. Ingest API — `app/api/ingest/route.ts`

`POST /api/ingest`  
Protected: requires admin auth (Supabase session cookie)

Steps:
1. Accept `multipart/form-data` with `file` and `clientId`
2. Validate file type (only PDF, DOCX, TXT, MD)
3. Validate file size (max 10MB)
4. Upload raw file to Supabase Storage at path: `documents/{clientId}/{documentId}/{filename}`
5. Insert row into `documents` table with `status: 'pending'`
6. Trigger `ingestDocument(documentId, clientId)` — run async (don't await in response, use background job pattern or just await and return when done for MVP)
7. Return `{ documentId, status: 'processing' }`

---

### 7. The Embeddable Widget

#### `public/embed.js` — What clients paste on their site

This is a ~60-line vanilla JS file. It:
1. Creates a floating chat button (bottom-right, colored with client's `primary_color`)
2. On click, opens a chat window (fixed position overlay, 380px wide, 600px tall)
3. The chat window is an `<iframe>` pointing to `${APP_URL}/widget/${clientId}`
4. Handles open/close toggle
5. No dependencies — pure vanilla JS

```html
<!-- Client pastes this ONE LINE on their site -->
<script src="https://yourapp.com/embed.js" data-client-id="CLIENT_UUID" defer></script>
```

#### `app/widget/[clientId]/page.tsx` — The iframe content

Standalone chat page that:
1. Fetches client config (bot name, greeting, color) from `/api/widget-config/[clientId]`
2. Renders `<ChatWindow>` component
3. Connects to `/api/chat` with streaming fetch
4. No navigation, no header — just the chat UI
5. Uses `primary_color` from client config for button/accent color
6. Mobile-optimized, no scrollbar on the outer container

---

### 8. Dashboard UI

Build a clean, dark-mode-first dashboard. Use shadcn/ui components throughout.

**Color palette**: near-black background `#0a0a0a`, card surfaces `#141414`, borders `#222`, primary accent `#6366f1` (indigo), text `#e5e5e5`.

**Typography**: `Inter` for body, `JetBrains Mono` for API keys and code snippets.

Pages to build:

**`/dashboard`** — Overview  
- Total clients count, total documents, total messages this month
- Recent activity feed

**`/dashboard/clients`** — Client list  
- Table: name, email, plan, status (active/inactive), document count, message count
- "Add Client" button → `/dashboard/clients/new`

**`/dashboard/clients/new`** — New client form  
Fields: Client Name, Email, Bot Name, Bot Greeting Message, Primary Color (color picker), Plan (select)  
On submit → create client → redirect to `/dashboard/clients/[clientId]/documents`

**`/dashboard/clients/[clientId]/documents`** — Document management  
- Upload zone (drag-and-drop or click) — accepts PDF, DOCX, TXT
- Document list table: name, size, status (pending/processing/ready/error), chunk count, upload date
- Delete document button (cascades to chunks)
- Status auto-refreshes every 3 seconds while any doc is in `processing` state

**`/dashboard/clients/[clientId]/widget`** — Embed code page  
- Show the one-line `<script>` tag to copy
- Show a live preview iframe of the widget
- Show API key with copy button
- Show color/name customization form (updates client record)

---

### 9. Auth

Use Supabase Auth. Dashboard is fully protected — redirect to `/login` if no session.  
The chat API (`/api/chat`) and widget config API are **public** — no auth required.  
The ingest API is **protected** — admin session required.

Only one admin user for now (you). No client-facing login needed in v1.

---

## IMPLEMENTATION RULES

1. **TypeScript strict mode** everywhere — no `any` unless absolutely necessary, and leave a `// TODO: type this properly` comment when you use it.

2. **Error handling** — every API route must return structured errors:
```json
{ "error": "Human-readable message", "code": "SNAKE_CASE_CODE" }
```

3. **Streaming** — the chat endpoint MUST stream. Use `ReadableStream`. Do not buffer the full response.

4. **Security** — the chat endpoint validates `clientId` before doing anything. No vectors from other clients should ever be accessible. Use `client_id` filter on every vector query — never query without it.

5. **No hardcoded keys** — everything from `process.env`. Throw an explicit error at startup if required env vars are missing.

6. **Document isolation** — every chunk in `document_chunks` has a `client_id`. The match_chunks RPC always filters by `match_client_id`. Test this explicitly.

7. **File size guard** — reject files > 10MB at the API layer before even reading them.

8. **Chunking quality** — preserve sentence boundaries. Use `separators: ['\n\n', '\n', '. ', ' ', '']` in that order. Each chunk must have `metadata.source` (filename) and `metadata.page` (if PDF) for citation capability later.

---

## BUILD SEQUENCE (Follow This Order)

```
Step 1: Init Next.js 14 project with TypeScript + Tailwind + shadcn/ui
Step 2: Set up Supabase project, run migration SQL, enable pgvector, create RPC
Step 3: Set up Supabase Storage bucket "documents" (private)
Step 4: Build lib/supabase/ clients (browser, server, admin)
Step 5: Build lib/rag/chunker.ts + lib/rag/ingest.ts
Step 6: Build lib/rag/retrieval.ts (including the SQL RPC)
Step 7: Build lib/llm/claude.ts with streaming
Step 8: Build /api/ingest route — test with a PDF upload manually
Step 9: Build /api/chat route with streaming — test with curl
Step 10: Build /api/widget-config/[clientId] route
Step 11: Build public/embed.js
Step 12: Build app/widget/[clientId]/page.tsx + ChatWindow component
Step 13: Build Supabase Auth (login page, middleware)
Step 14: Build full dashboard UI (clients list → new client → documents → widget page)
Step 15: Wire everything together, test end-to-end with a real PDF
Step 16: README with setup instructions
```

---

## PACKAGES TO INSTALL

```bash
npm install @supabase/supabase-js @supabase/ssr
npm install @anthropic-ai/sdk openai
npm install pdf-parse mammoth
npm install langchain @langchain/openai
npm install @radix-ui/react-dialog @radix-ui/react-dropdown-menu
npm install lucide-react clsx tailwind-merge
npm install react-dropzone
```

---

## SUCCESS CRITERIA — Done When:

- [ ] Upload a PDF for a client → status goes pending → processing → ready
- [ ] Chat widget on `/widget/[clientId]` answers questions from that PDF
- [ ] A different client's widget has no access to the first client's chunks
- [ ] Responses stream token by token, not all at once
- [ ] Embed snippet works when pasted into a blank HTML file
- [ ] Dashboard shows real data from Supabase
- [ ] Deleting a document removes its chunks from the vector store

---

## NOTES FOR THE AGENT

- Do not use LangChain's built-in vector store abstractions — write raw SQL/RPC calls to Supabase directly. It's cleaner and you control it fully.
- Do not use OpenAI's assistants API or any stateful API. This is stateless per request.
- History is passed in the request body by the frontend. The backend is stateless.
- When in doubt on UI, default to a clean dark table layout — no unnecessary cards, no carousels.
- If a library doesn't exist or has breaking changes, find the correct current alternative and proceed.
- Comment every non-obvious line in the RAG pipeline — this is the core IP.
