import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import db from '@/lib/db';

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { projectId, sessionId, message } = body;

  if (!projectId || !sessionId || !message) {
    return NextResponse.json(
      { error: 'projectId, sessionId, and message are required' },
      { status: 400 }
    );
  }

  const project = db.prepare(
    'SELECT * FROM projects WHERE id = ? AND subscription_status = ?'
  ).get(projectId, 'active') as { id: string; name: string; website_url: string } | undefined;

  if (!project) {
    return NextResponse.json(
      { error: 'Project not found or inactive' },
      { status: 404 }
    );
  }

  try {
    db.prepare(
      'INSERT INTO chat_logs (project_id, session_id, role, content) VALUES (?, ?, ?, ?)'
    ).run(projectId, sessionId, 'user', message);

    const contextChunks = await retrieveContext(projectId, message, 5);
    const context = contextChunks.map(c => c.content).join('\n\n');
    const reply = await generateReply(project.name, context, message);

    db.prepare(
      'INSERT INTO chat_logs (project_id, session_id, role, content) VALUES (?, ?, ?, ?)'
    ).run(projectId, sessionId, 'assistant', reply);

    return NextResponse.json({ reply });
  } catch (err) {
    console.error('Chat error:', err);
    return NextResponse.json(
      { error: 'Failed to generate response' },
      { status: 500 }
    );
  }
}

async function retrieveContext(
  projectId: string,
  query: string,
  limit: number
): Promise<{ content: string }[]> {
  const chunks = db.prepare(
    'SELECT id, content, embedding FROM chunks WHERE project_id = ?'
  ).all(projectId) as { id: string; content: string; embedding: Buffer }[];

  if (chunks.length === 0) return [];

  const queryEmbedding = await getEmbedding(query);
  if (!queryEmbedding) {
    return chunks.slice(0, limit);
  }

  const scored = chunks.map(chunk => {
    const embedding = Array.from(new Float32Array(chunk.embedding.buffer));
    const score = cosineSimilarity(queryEmbedding, embedding);
    return { content: chunk.content, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  
  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

async function getEmbedding(text: string): Promise<number[] | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey === 'sk-your-openai-api-key') {
    return Array.from({ length: 1536 }, () => Math.random() - 0.5);
  }

  try {
    const res = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'text-embedding-ada-002',
        input: text.substring(0, 8000),
      }),
    });

    const data = await res.json();
    return data.data[0].embedding;
  } catch (err) {
    console.error('Embedding error:', err);
    return null;
  }
}

async function generateReply(
  projectName: string,
  context: string,
  userMessage: string
): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey === 'sk-your-openai-api-key') {
    if (context) {
      return `Thanks for your message! Based on ${projectName}'s content, here's what I found: ${context.substring(0, 200)}... (Demo mode - add OPENAI_API_KEY for real AI responses)`;
    }
    return `Thanks for your message! I'm ${projectName}'s assistant. (Demo mode - add OPENAI_API_KEY for real AI responses)`;
  }

  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: `You are a helpful customer support assistant for ${projectName}. Use the following context to answer the user's question. If you don't know the answer based on the context, say so politely.\n\nContext:\n${context || 'No context available.'}`
          },
          { role: 'user', content: userMessage }
        ],
        max_tokens: 500,
      }),
    });

    const data = await res.json();
    return data.choices[0].message.content;
  } catch (err) {
    console.error('OpenAI error:', err);
    return 'I apologize, but I am experiencing technical difficulties. Please try again later.';
  }
}
