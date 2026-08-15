import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/db';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const project = db.prepare('SELECT id FROM projects WHERE id = ?').get(id);
  if (!project) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  }

  const logs = db.prepare(
    'SELECT * FROM chat_logs WHERE project_id = ? ORDER BY created_at DESC LIMIT 50'
  ).all(id);

  return NextResponse.json(logs);
}
