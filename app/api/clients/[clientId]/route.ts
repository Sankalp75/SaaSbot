import { NextRequest, NextResponse } from "next/server";
import { getAdminUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getAdminClient } from "@/lib/supabase/admin";

const UPDATABLE = [
  "name",
  "email",
  "bot_name",
  "bot_greeting",
  "primary_color",
  "plan",
  "is_active",
] as const;

type Params = { params: Promise<{ clientId: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  if (!(await getAdminUser())) {
    return NextResponse.json({ error: "Unauthorized", code: "UNAUTHORIZED" }, { status: 401 });
  }
  const { clientId } = await params;
  const supabase = await createClient();
  const { data, error } = await supabase.from("clients").select("*").eq("id", clientId).single();
  if (error || !data) {
    return NextResponse.json({ error: "Client not found", code: "CLIENT_NOT_FOUND" }, { status: 404 });
  }
  return NextResponse.json(data);
}

export async function PATCH(request: NextRequest, { params }: Params) {
  if (!(await getAdminUser())) {
    return NextResponse.json({ error: "Unauthorized", code: "UNAUTHORIZED" }, { status: 401 });
  }
  const { clientId } = await params;
  const body = await request.json().catch(() => ({}));

  const updates: Record<string, unknown> = {};
  for (const key of UPDATABLE) {
    if (key in body) updates[key] = body[key];
  }
  if (Object.keys(updates).length === 0) {
    return NextResponse.json(
      { error: "No updatable fields provided", code: "NO_FIELDS" },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("clients")
    .update(updates)
    .eq("id", clientId)
    .select()
    .single();

  if (error || !data) {
    return NextResponse.json({ error: error?.message ?? "Not found", code: "DB_ERROR" }, { status: 400 });
  }
  return NextResponse.json(data);
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  if (!(await getAdminUser())) {
    return NextResponse.json({ error: "Unauthorized", code: "UNAUTHORIZED" }, { status: 401 });
  }
  const { clientId } = await params;

  // Chunks/sessions/messages cascade via FK; remove storage files best-effort.
  const admin = getAdminClient();
  const { data: docs } = await admin
    .from("documents")
    .select("storage_path")
    .eq("client_id", clientId);

  const supabase = await createClient();
  const { error } = await supabase.from("clients").delete().eq("id", clientId);
  if (error) {
    return NextResponse.json({ error: error.message, code: "DB_ERROR" }, { status: 500 });
  }

  if (docs && docs.length > 0) {
    await admin.storage.from("documents").remove(docs.map((d) => d.storage_path));
  }
  return NextResponse.json({ ok: true });
}
