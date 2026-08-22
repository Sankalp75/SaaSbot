import { PDFParse } from "pdf-parse";
import mammoth from "mammoth";
import { chunkPages } from "@/lib/rag/chunker";
import { embedTexts } from "@/lib/rag/embeddings";
import { getAdminClient } from "@/lib/supabase/admin";

const EMBED_BATCH_SIZE = 100;

interface ParsedDoc {
  pages: { text: string; page?: number }[];
}

/**
 * Full ingestion pipeline: storage → parse → chunk → embed → insert vectors.
 * Marks the document ready/error when done.
 */
export async function ingestDocument(
  documentId: string,
  clientId: string
): Promise<void> {
  const supabase = getAdminClient();

  try {
    await supabase
      .from("documents")
      .update({ status: "processing" })
      .eq("id", documentId);

    const { data: doc, error: docErr } = await supabase
      .from("documents")
      .select("file_name, file_type, storage_path")
      .eq("id", documentId)
      .single();
    if (docErr || !doc) throw new Error(`Document not found: ${docErr?.message}`);

    // 1. Fetch raw file from storage (service role).
    const { data: fileData, error: dlErr } = await supabase.storage
      .from("documents")
      .download(doc.storage_path);
    if (dlErr || !fileData) throw new Error(`Storage download failed: ${dlErr?.message}`);
    const buffer = Buffer.from(await fileData.arrayBuffer());

    // 2. Parse based on file type.
    const parsed = await parseFile(buffer, doc.file_type);

    // 3. Chunk with sentence-boundary-preserving splitter.
    const chunks = await chunkPages(parsed.pages, doc.file_name);
    if (chunks.length === 0) throw new Error("No text content extracted from file");

    // 4. Embed in batches of 100 to stay under rate limits.
    const rows: {
      client_id: string;
      document_id: string;
      content: string;
      metadata: Record<string, unknown>;
      embedding: string;
    }[] = [];

    for (let i = 0; i < chunks.length; i += EMBED_BATCH_SIZE) {
      const batch = chunks.slice(i, i + EMBED_BATCH_SIZE);
      const vectors = await embedTexts(batch.map((c) => c.content));
      vectors.forEach((embedding, idx) => {
        rows.push({
          client_id: clientId,
          document_id: documentId,
          content: batch[idx].content,
          metadata: batch[idx].metadata,
          // pgvector accepts a literal "[1,2,3]" string via JSON cast.
          embedding: JSON.stringify(embedding),
        });
      });
    }

    // 5. Insert all vectors.
    const { error: insertErr } = await supabase
      .from("document_chunks")
      .insert(rows);
    if (insertErr) throw new Error(`Chunk insert failed: ${insertErr.message}`);

    // 6. Mark ready.
    const { error: updErr } = await supabase
      .from("documents")
      .update({ status: "ready", chunk_count: rows.length, error_message: null })
      .eq("id", documentId);
    if (updErr) throw new Error(`Status update failed: ${updErr.message}`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`Ingestion failed for document ${documentId}:`, message);
    await supabase
      .from("documents")
      .update({ status: "error", error_message: message })
      .eq("id", documentId);
  }
}

async function parseFile(buffer: Buffer, fileType: string): Promise<ParsedDoc> {
  switch (fileType) {
    case "application/pdf": {
      const parser = new PDFParse({ data: new Uint8Array(buffer) });
      try {
        const result = await parser.getText();
        return {
          pages: result.pages.map((p) => ({ text: p.text, page: p.num })),
        };
      } finally {
        await parser.destroy();
      }
    }
    case "application/vnd.openxmlformats-officedocument.wordprocessingml.document": {
      const { value } = await mammoth.extractRawText({ buffer });
      return { pages: [{ text: value }] };
    }
    default:
      // txt / md
      return { pages: [{ text: buffer.toString("utf-8") }] };
  }
}
