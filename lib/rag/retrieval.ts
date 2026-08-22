import { embedTexts } from "@/lib/rag/embeddings";
import { getAdminClient } from "@/lib/supabase/admin";

export interface RetrievedChunk {
  id: string;
  content: string;
  metadata: Record<string, unknown>;
  similarity: number;
}

/**
 * Embed the query and run the match_chunks RPC scoped to clientId.
 * Tenant isolation: match_client_id filter is mandatory on every call.
 * Returns [] when nothing clears the threshold — caller makes the bot say
 * it doesn't know.
 */
export async function retrieveContext(
  query: string,
  clientId: string,
  topK: number = 5
): Promise<RetrievedChunk[]> {
  const [embedding] = await embedTexts([query]);

  const { data, error } = await getAdminClient().rpc("match_chunks", {
    query_embedding: JSON.stringify(embedding),
    match_client_id: clientId,
    match_threshold: 0.7,
    match_count: topK,
  });

  if (error) throw new Error(`Vector search failed: ${error.message}`);
  return (data ?? []) as RetrievedChunk[];
}
