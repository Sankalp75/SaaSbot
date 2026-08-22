"use client";

export function TypingIndicator() {
  return (
    <div className="flex gap-1 self-start rounded-2xl rounded-bl-sm bg-surface px-4 py-3">
      {[0, 150, 300].map((delay) => (
        <span
          key={delay}
          className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted"
          style={{ animationDelay: `${delay}ms` }}
        />
      ))}
    </div>
  );
}
