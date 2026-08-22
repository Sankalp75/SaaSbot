import { NextRequest, NextResponse } from "next/server";
import { getAdminUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  if (!(await getAdminUser())) {
    return NextResponse.json({ error: "Unauthorized", code: "UNAUTHORIZED" }, { status: 401 });
  }

  const supabase = await createClient();
  const { data: clients, error } = await supabase
    .from("clients")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) {
    return NextResponse.json({ error: error.message, code: "DB_ERROR" }, { status: 500 });
  }

  // Per-client document and message counts for the list table.
  const [docsRes, msgsRes] = await Promise.all([
    supabase.from("documents").select("client_id"),
    supabase.from("chat_messages").select("client_id"),
  ]);

  const docCounts = new Map<string, number>();
  docsRes.data?.forEach((d) => docCounts.set(d.client_id, (docCounts.get(d.client_id) ?? 0) + 1));
  const msgCounts = new Map<string, number>();
  msgsRes.data?.forEach((m) => msgCounts.set(m.client_id, (msgCounts.get(m.client_id) ?? 0) + 1));

  return NextResponse.json(
    clients.map((c) => ({
      ...c,
      document_count: docCounts.get(c.id) ?? 0,
      message_count: msgCounts.get(c.id) ?? 0,
    }))
  );
}

export async function POST(request: NextRequest) {
  if (!(await getAdminUser())) {
    return NextResponse.json({ error: "Unauthorized", code: "UNAUTHORIZED" }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const { name, email, bot_name, bot_greeting, primary_color, plan } = body;

  if (!name || !email) {
    return NextResponse.json(
      { error: "name and email are required", code: "MISSING_FIELDS" },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("clients")
    .insert({
      name,
      email,
      ...(bot_name !== undefined && { bot_name }),
      ...(bot_greeting !== undefined && { bot_greeting }),
      ...(primary_color !== undefined && { primary_color }),
      ...(plan !== undefined && { plan }),
    })
    .select()
    .single();

  if (error) {
    const status = error.code === "23505" ? 409 : 500;
    return NextResponse.json(
      {
        error: error.code === "23505" ? "A client with that email already exists" : error.message,
        code: error.code === "23505" ? "EMAIL_TAKEN" : "DB_ERROR",
      },
      { status }
    );
  }
  return NextResponse.json(data, { status: 201 });
}
