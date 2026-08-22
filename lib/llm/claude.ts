import Anthropic from "@anthropic-ai/sdk";

export interface ChatHistoryMessage {
  role: "user" | "assistant";
  content: string;
}

let anthropic: Anthropic | null = null;

function getClient(): Anthropic {
  if (!anthropic) {
    if (!process.env.ANTHROPIC_API_KEY) {
      throw new Error("Missing required env var: ANTHROPIC_API_KEY");
    }
    anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  }
  return anthropic;
}

/**
 * Stream a Claude response grounded in retrieved context.
 * Yields text deltas as they arrive.
 */
export async function* streamChatResponse(
  userMessage: string,
  context: string[],
  chatHistory: ChatHistoryMessage[],
  clientConfig: { botName: string }
): AsyncGenerator<string> {
  const system = `You are ${clientConfig.botName}, an AI assistant for this business.
Answer questions based ONLY on the context provided below.
If the answer is not in the context, say: "I don't have information about that. Please contact us directly."
Do not make up information. Be concise, helpful, and professional.
Keep answers under 150 words unless the question requires detail.

CONTEXT:
${context.join("\n\n---\n\n")}`;

  const stream = getClient().messages.stream({
    model: "claude-sonnet-4-6",
    max_tokens: 1024,
    system,
    messages: [...chatHistory.slice(-10), { role: "user", content: userMessage }],
  });

  for await (const event of stream) {
    if (
      event.type === "content_block_delta" &&
      event.delta.type === "text_delta"
    ) {
      yield event.delta.text;
    }
  }
}
