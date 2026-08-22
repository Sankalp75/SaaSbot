import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { getAdminUser } from "@/lib/auth";
import { getAdminClient } from "@/lib/supabase/admin";
import { ingestDocument } from "@/lib/rag/ingest";

export const runtime = "nodejs";
export const maxDuration = 300;

const ALLOWED_TYPES: Record<string, string> = {
  "application/pdf": "pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "text/plain": "txt",
  "text/markdown": "md",
};
const MAX_SIZE = 10 * 1024 * 1024; // 10MB

function apiError(error: string, code: string, status: number) {
  return NextResponse.json({ error, code }, { status });
}

export async function POST(request: NextRequest) {
  const user = await getAdminUser();
  if (!user) return apiError("Unauthorized", "UNAUTHORIZED", 401);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return apiError("Expected multipart/form-data", "BAD_REQUEST", 400);
  }

  const file = form.get("file");
  const clientId = form.get("clientId");
  if (!(file instanceof File) || typeof clientId !== "string") {
    return apiError("file and clientId are required", "MISSING_FIELDS", 400);
  }

  // Guard before reading the body into memory.
  if (file.size > MAX_SIZE) {
    return apiError("File exceeds 10MB limit", "FILE_TOO_LARGE", 413);
  }
  const ext = ALLOWED_TYPES[file.type] ?? file.name.split(".").pop()?.toLowerCase();
  if (!ext || !["pdf", "docx", "txt", "md"].includes(ext)) {
    return apiError("Only PDF, DOCX, TXT and MD files are supported", "UNSUPPORTED_TYPE", 415);
  }

  const supabase = getAdminClient();

  const { data: client } = await supabase
    .from("clients")
    .select("id")
    .eq("id", clientId)
    .single();
  if (!client) return apiError("Client not found", "CLIENT_NOT_FOUND", 404);

  const documentId = randomUUID();
  const storagePath = `documents/${clientId}/${documentId}/${file.name}`;

  const { error: uploadErr } = await supabase.storage
    .from("documents")
    .upload(storagePath, file, { contentType: file.type || "application/octet-stream" });
  if (uploadErr) return apiError(`Storage upload failed: ${uploadErr.message}`, "UPLOAD_FAILED", 500);

  const { error: insertErr } = await supabase.from("documents").insert({
    id: documentId,
    client_id: clientId,
    file_name: file.name,
    file_type: file.type || ext,
    file_size: file.size,
    storage_path: storagePath,
    status: "pending",
  });
  if (insertErr) return apiError(`Failed to record document: ${insertErr.message}`, "DB_ERROR", 500);

  // MVP: run inline and return the final status. Move to a background queue
  // when documents get big enough to time out serverless functions.
  await ingestDocument(documentId, clientId);

  const { data: doc } = await supabase
    .from("documents")
    .select("status, error_message")
    .eq("id", documentId)
    .single();

  return NextResponse.json({
    documentId,
    status: doc?.status ?? "processing",
    error: doc?.error_message ?? null,
  });
}
