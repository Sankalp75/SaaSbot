const MODEL = "gemini-embedding-001";
// MRL-truncated to 1536 dims so vectors fit the existing vector(1536) column.
const DIMENSIONS = 1536;

function apiKey(): string {
  const key = process.env.GOOGLE_API_KEY;
  if (!key) throw new Error("Missing required env var: GOOGLE_API_KEY");
  return key;
}

/**
 * Embed texts via Google's batchEmbedContents endpoint (free tier).
 * Returns one 1536-dim vector per input, order preserved.
 */
export async function embedTexts(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:batchEmbedContents?key=${apiKey()}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requests: texts.map((text) => ({
          model: `models/${MODEL}`,
          content: { parts: [{ text: text.substring(0, 8000) }] },
          outputDimensionality: DIMENSIONS,
        })),
      }),
    }
  );

  if (!res.ok) {
    throw new Error(`Embedding API failed (${res.status}): ${await res.text()}`);
  }

  const data = (await res.json()) as { embeddings: { values: number[] }[] };
  return data.embeddings.map((e) => e.values);
}
