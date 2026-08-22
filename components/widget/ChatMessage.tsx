"use client";

export interface Message {
  role: "user" | "assistant";
  content: string;
}

export function ChatMessage({ message, primaryColor }: { message: Message; primaryColor: string }) {
  const isUser = message.role === "user";

  return (
    <div
      className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
        isUser ? "self-end text-white" : "self-start bg-surface"
      } ${isUser ? "rounded-br-sm" : "rounded-bl-sm"}`}
      style={isUser ? { background: primaryColor } : undefined}
    >
      {message.content}
    </div>
  );
}
