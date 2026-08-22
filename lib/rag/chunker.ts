import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import type { Document } from "@langchain/core/documents";

/**
 * Chunk text preserving sentence/paragraph boundaries.
 * Each output chunk carries metadata.source (filename) and metadata.page when provided.
 */
export async function chunkPages(
  pages: { text: string; page?: number }[],
  source: string
): Promise<{ content: string; metadata: Record<string, unknown> }[]> {
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 800,
    chunkOverlap: 150,
    separators: ["\n\n", "\n", ". ", " ", ""],
  });

  // Feed each page as its own document so page numbers survive chunking.
  const docs: Document[] = pages
    .filter((p) => p.text.trim().length > 0)
    .map((p) => ({
      pageContent: p.text,
      metadata: p.page !== undefined ? { source, page: p.page } : { source },
    }));

  const chunks = await splitter.splitDocuments(docs);

  return chunks.map((c) => ({ content: c.pageContent, metadata: c.metadata }));
}
