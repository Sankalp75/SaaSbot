"use client";

import { useState } from "react";

export function ChatInput({
  onSend,
  disabled,
}: {
  onSend: (text: string) => void;
  disabled: boolean;
}) {
  const [text, setText] = useState("");

  function submit() {
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    setText("");
    onSend(trimmed);
  }

  return (
    <div className="flex shrink-0 gap-2 border-t border-border p-3">
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && submit()}
        placeholder="Type a message…"
        className="h-10 flex-1 rounded-lg border border-border bg-surface px-3 text-sm outline-none focus:border-primary"
      />
      <button
        onClick={submit}
        disabled={disabled}
        className="h-10 rounded-lg px-4 text-sm font-medium text-white disabled:opacity-50"
        style={{ background: "var(--color-primary)" }}
      >
        Send
      </button>
    </div>
  );
}
