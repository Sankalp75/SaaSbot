import { NextRequest, NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";

// Public: the embeddable widget needs config before any user auth exists.
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ clientId: string }> }
) {
  const { clientId } = await params;

  const { data, error } = await getAdminClient()
    .from("clients")
    .select("name, bot_name, bot_greeting, primary_color")
    .eq("id", clientId)
    .eq("is_active", true)
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: "Client not found or inactive", code: "CLIENT_NOT_FOUND" },
      { status: 404 }
    );
  }
  return NextResponse.json(data);
}
