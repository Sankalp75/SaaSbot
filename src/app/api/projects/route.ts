import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import db from '@/lib/db';

function generateApiKey() {
  return 'sk_' + randomUUID().replace(/-/g, '');
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { name, website_url } = body;

  if (!name || !website_url) {
    return NextResponse.json(
      { error: 'Name and website_url are required' },
      { status: 400 }
    );
  }

  const id = randomUUID();
  const api_key = generateApiKey();

  try {
    db.prepare(
      'INSERT INTO projects (id, name, website_url, api_key) VALUES (?, ?, ?, ?)'
    ).run(id, name, website_url, api_key);

    return NextResponse.json({ id, name, website_url, api_key });
  } catch (err) {
    return NextResponse.json(
      { error: 'Failed to create project' },
      { status: 500 }
    );
  }
}

export async function GET() {
  const projects = db.prepare('SELECT * FROM projects ORDER BY created_at DESC').all();
  return NextResponse.json(projects);
}
