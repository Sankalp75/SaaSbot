import { NextRequest } from "next/server";
import { randomUUID } from "crypto";
import { getAdminClient } from "@/lib/supabase/admin";
import { retrieveContext } from "@/lib/rag/retrieval";
import { streamChatResponse, type ChatHistoryMessage } from "@/lib/llm/claude";

export const runtime = "nodejs";
export const maxDuration = 300;

const NO_CONTEXT_ANSWER =
  "I don't have information about that. Please contact us directly.";

function sse(event: Record<string, unknown>) {
  return `data: ${JSON.stringify(event)}\n\n`;
}

export async function POST(request: NextRequest) {
  let body: {
    clientId?: string;
    sessionId?: string | null;
    message?: string;
    history?: ChatHistoryMessage[];
  };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body", code: "BAD_REQUEST" }, { status: 400 });
  }

  const { clientId, sessionId, message, history } = body;
  if (!clientId || !message) {
    return Response.json(
      { error: "clientId and message are required", code: "MISSING_FIELDS" },
      { status: 400 }
    );
  }
  if (message.length > 4000) {
    return Response.json({ error: "Message too long", code: "MESSAGE_TOO_LONG" }, { status: 413 });
  }

  // Public endpoint: validate the client exists and is active before anything else.
  const supabase = getAdminClient();
  const { data: client } = await supabase
    .from("clients")
    .select("id, bot_name")
    .eq("id", clientId)
    .eq("is_active", true)
    .single();

  if (!client) {
    return Response.json(
      { error: "Client not found or inactive", code: "CLIENT_NOT_FOUND" },
      { status: 404 }
    );
  }

  const safeHistory: ChatHistoryMessage[] = Array.isArray(history)
    ? history
        .filter(
          (m): m is ChatHistoryMessage =>
            !!m &&
            (m.role === "user" || m.role === "assistant") &&
            typeof m.content === "string"
        )
        .slice(-10)
        .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }))
    : [];

  const effectiveSessionId = sessionId || randomUUID().replace(/-/g, "");

  let contextChunks;
  try {
    contextChunks = await retrieveContext(message, clientId);
  } catch (err) {
    console.error("Retrieval error:", err);
    return Response.json({ error: "Retrieval failed", code: "RETRIEVAL_ERROR" }, { status: 500 });
  }

  const context = contextChunks.map((c) => c.content);

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      controller.enqueue(
        encoder.encode(sse({ type: "session", sessionId: effectiveSessionId }))
      );

      let full = "";
      try {
        if (context.length === 0) {
          full = NO_CONTEXT_ANSWER;
          controller.enqueue(encoder.encode(sse({ type: "delta", text: full })));
        } else {
          for await (const delta of streamChatResponse(
            message,
            context,
            safeHistory,
            { botName: client.bot_name }
          )) {
            full += delta;
            controller.enqueue(encoder.encode(sse({ type: "delta", text: delta })));
          }
        }
        controller.enqueue(encoder.encode(sse({ type: "done" })));
      } catch (err) {
        console.error("Chat stream error:", err);
        controller.enqueue(
          encoder.encode(sse({ type: "error", error: "Failed to generate response" }))
        );
      } finally {
        controller.close();
        // Fire-and-forget logging — never blocks the response.
        logMessages(clientId, effectiveSessionId, message, full).catch((err) =>
          console.error("Chat log error:", err)
        );
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}

async function logMessages(
  clientId: string,
  sessionToken: string,
  userMessage: string,
  assistantMessage: string
) {
  const supabase = getAdminClient();

  const { data: existing } = await supabase
    .from("chat_sessions")
    .select("id")
    .eq("session_token", sessionToken)
    .single();

  let sessionId = existing?.id;
  if (!sessionId) {
    const { data: created, error } = await supabase
      .from("chat_sessions")
      .insert({ client_id: clientId, session_token: sessionToken })
      .select("id")
      .single();
    if (error || !created) throw new Error(error?.message ?? "session insert failed");
    sessionId = created.id;
  }

  await Promise.all([
    supabase.from("chat_messages").insert([
      { session_id: sessionId, client_id: clientId, role: "user", content: userMessage },
      { session_id: sessionId, client_id: clientId, role: "assistant", content: assistantMessage },
    ]),
    supabase
      .from("chat_sessions")
      .update({ last_message_at: new Date().toISOString() })
      .eq("id", sessionId),
  ]);
}
