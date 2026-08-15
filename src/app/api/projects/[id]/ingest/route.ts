import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import db from '@/lib/db';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);

  if (!project) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  }

  try {
    const websiteUrl = (project as { website_url: string }).website_url;
    const pages = await crawlWebsite(websiteUrl);
    
    // Clear old data
    db.prepare('DELETE FROM chunks WHERE project_id = ?').run(id);
    db.prepare('DELETE FROM pages WHERE project_id = ?').run(id);

    let totalChunks = 0;

    for (const page of pages) {
      const pageId = randomUUID();
      db.prepare(
        'INSERT INTO pages (id, project_id, url, content) VALUES (?, ?, ?, ?)'
      ).run(pageId, id, page.url, page.content);

      const chunks = chunkText(page.content, 500, 50);
      for (const chunk of chunks) {
        const embedding = await getEmbedding(chunk);
        if (embedding) {
          db.prepare(
            'INSERT INTO chunks (id, project_id, page_id, content, embedding) VALUES (?, ?, ?, ?, ?)'
          ).run(randomUUID(), id, pageId, chunk, Buffer.from(new Float32Array(embedding).buffer));
          totalChunks++;
        }
      }
    }

    return NextResponse.json({ 
      success: true, 
      pages: pages.length, 
      chunks: totalChunks 
    });
  } catch (err) {
    console.error('Ingestion error:', err);
    return NextResponse.json(
      { error: 'Failed to ingest website' },
      { status: 500 }
    );
  }
}

async function crawlWebsite(baseUrl: string): Promise<{ url: string; content: string }[]> {
  const pages: { url: string; content: string }[] = [];
  const visited = new Set<string>();
  const queue = [baseUrl];
  const maxPages = 20;

  while (queue.length > 0 && pages.length < maxPages) {
    const url = queue.shift()!;
    if (visited.has(url)) continue;
    visited.add(url);

    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'ChatBot-Crawler/1.0' },
        signal: AbortSignal.timeout(10000),
      });

      if (!res.ok) continue;
      
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('text/html')) continue;

      const html = await res.text();
      const text = htmlToText(html);
      
      if (text.trim().length > 50) {
        pages.push({ url, content: text });
      }

      // Extract links
      const linkRegex = /href=["'](https?:\/\/[^"']+)/g;
      let match;
      while ((match = linkRegex.exec(html)) !== null) {
        const link = match[1];
        if (link.startsWith(new URL(url).origin) && !visited.has(link)) {
          queue.push(link);
        }
      }
    } catch (err) {
      console.error(`Failed to crawl ${url}:`, err);
    }
  }

  return pages;
}

function htmlToText(html: string): string {
  let text = html;
  text = text.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '');
  text = text.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '');
  text = text.replace(/<[^>]+>/g, ' ');
  text = text.replace(/\s+/g, ' ');
  text = text.replace(/&nbsp;/g, ' ');
  text = text.replace(/&amp;/g, '&');
  text = text.replace(/&lt;/g, '<');
  text = text.replace(/&gt;/g, '>');
  text = text.replace(/&quot;/g, '"');
  return text.trim();
}

function chunkText(text: string, chunkSize: number, overlap: number): string[] {
  const chunks: string[] = [];
  const words = text.split(/\s+/);
  
  for (let i = 0; i < words.length; i += chunkSize - overlap) {
    const chunk = words.slice(i, i + chunkSize).join(' ');
    if (chunk.trim().length > 0) {
      chunks.push(chunk);
    }
  }
  
  return chunks;
}

async function getEmbedding(text: string): Promise<number[] | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey === 'sk-your-openai-api-key') {
    // Dummy embedding for demo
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
