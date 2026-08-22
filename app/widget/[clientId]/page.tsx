"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { ChatWindow } from "@/components/widget/ChatWindow";

interface WidgetConfig {
  name: string;
  bot_name: string;
  bot_greeting: string;
  primary_color: string;
}

export default function WidgetPage() {
  const { clientId } = useParams<{ clientId: string }>();
  const [config, setConfig] = useState<WidgetConfig | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetch(`/api/widget-config/${clientId}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setConfig)
      .catch(() => setError(true));
  }, [clientId]);

  if (error) {
    return (
      <div className="flex h-screen items-center justify-center p-6 text-center text-sm text-muted">
        This chatbot is unavailable.
      </div>
    );
  }
  if (!config) return null;

  return <ChatWindow clientId={clientId} config={config} />;
}
