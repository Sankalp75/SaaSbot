"use client";

import { useRef, useState } from "react";
import { ChatMessage, type Message } from "@/components/widget/ChatMessage";
import { ChatInput } from "@/components/widget/ChatInput";
import { TypingIndicator } from "@/components/widget/TypingIndicator";

interface WidgetConfig {
  name: string;
  bot_name: string;
  bot_greeting: string;
  primary_color: string;
}

export function ChatWindow({ clientId, config }: { clientId: string; config: WidgetConfig }) {
  const [messages, setMessages] = useState<Message[]>(
    config.bot_greeting ? [{ role: "assistant", content: config.bot_greeting }] : []
  );
  const [streaming, setStreaming] = useState(false);
  const sessionIdRef = useRef<string | null>(null);

  async function send(text: string) {
    const history = messages.filter((m) => m.content !== config.bot_greeting);
    setMessages((m) => [...m, { role: "user", content: text }, { role: "assistant", content: "" }]);
    setStreaming(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId,
          sessionId: sessionIdRef.current,
          message: text,
          history,
        }),
      });
      if (!res.ok || !res.body) throw new Error("Chat request failed");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const events = buffer.split("\n\n");
        buffer = events.pop() ?? "";

        for (const event of events) {
          if (!event.startsWith("data: ")) continue;
          const payload = JSON.parse(event.slice(6));

          if (payload.type === "session") {
            sessionIdRef.current = payload.sessionId;
          } else if (payload.type === "delta") {
            setMessages((m) => {
              const copy = [...m];
              copy[copy.length - 1] = {
                role: "assistant",
                content: copy[copy.length - 1].content + payload.text,
              };
              return copy;
            });
          } else if (payload.type === "error") {
            throw new Error(payload.error);
          }
        }
      }
    } catch {
      setMessages((m) => {
        const copy = [...m];
        copy[copy.length - 1] = {
          role: "assistant",
          content: "Sorry, something went wrong. Please try again.",
        };
        return copy;
      });
    } finally {
      setStreaming(false);
    }
  }

  return (
    <div className="flex h-screen flex-col bg-background">
      <header
        className="shrink-0 px-4 py-3 text-sm font-semibold text-white"
        style={{ background: config.primary_color }}
      >
        {config.bot_name}
      </header>

      <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
        {messages.map((m, i) => (
          <ChatMessage key={i} message={m} primaryColor={config.primary_color} />
        ))}
        {streaming && messages[messages.length - 1]?.content === "" && <TypingIndicator />}
      </div>

      <ChatInput onSend={send} disabled={streaming} />
    </div>
  );
}
