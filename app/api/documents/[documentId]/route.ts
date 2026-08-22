import { NextRequest, NextResponse } from "next/server";
import { getAdminUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getAdminClient } from "@/lib/supabase/admin";

type Params = { params: Promise<{ documentId: string }> };

export async function DELETE(_request: NextRequest, { params }: Params) {
  if (!(await getAdminUser())) {
    return NextResponse.json({ error: "Unauthorized", code: "UNAUTHORIZED" }, { status: 401 });
  }
  const { documentId } = await params;

  const admin = getAdminClient();
  const { data: doc } = await admin
    .from("documents")
    .select("storage_path")
    .eq("id", documentId)
    .single();

  // Chunks cascade via FK on documents.id.
  const supabase = await createClient();
  const { error } = await supabase.from("documents").delete().eq("id", documentId);
  if (error) {
    return NextResponse.json({ error: error.message, code: "DB_ERROR" }, { status: 500 });
  }

  if (doc?.storage_path) {
    await admin.storage.from("documents").remove([doc.storage_path]);
  }
  return NextResponse.json({ ok: true });
}
