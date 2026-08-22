"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface Client {
  id: string;
  name: string;
  api_key: string;
  bot_name: string;
  bot_greeting: string;
  primary_color: string;
}

export default function WidgetPage() {
  const { clientId } = useParams<{ clientId: string }>();
  const [client, setClient] = useState<Client | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/clients/${clientId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then(setClient);
  }, [clientId]);

  function copy(text: string, label: string) {
    navigator.clipboard.writeText(text);
    setCopied(label);
    setTimeout(() => setCopied(null), 1500);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!client) return;
    setSaving(true);
    setSaved(false);

    const res = await fetch(`/api/clients/${clientId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bot_name: client.bot_name,
        bot_greeting: client.bot_greeting,
        primary_color: client.primary_color,
      }),
    });
    if (res.ok) setSaved(true);
    setSaving(false);
  }

  if (!client) return <p className="text-muted">Loading…</p>;

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const embedCode = `<script src="${appUrl}/embed.js" data-client-id="${client.id}" defer></script>`;

  const inputCls =
    "h-10 w-full rounded-md border border-border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-6 text-2xl font-semibold">Widget</h1>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Embed code</CardTitle>
          <p className="text-sm text-muted">Paste this one line before &lt;/body&gt; on your site.</p>
        </CardHeader>
        <CardContent>
          <div className="flex items-start gap-2">
            <code className="flex-1 break-all rounded-md bg-background p-3 font-mono text-xs">
              {embedCode}
            </code>
            <button
              onClick={() => copy(embedCode, "embed")}
              className="shrink-0 rounded-md bg-primary px-3 py-2 text-xs font-medium text-white hover:bg-primary-hover"
            >
              {copied === "embed" ? "Copied!" : "Copy"}
            </button>
          </div>
        </CardContent>
      </Card>

      <div className="mb-6 grid grid-cols-[1fr_380px] gap-4">
        <Card>
          <CardHeader><CardTitle>API Key</CardTitle></CardHeader>
          <CardContent>
            <div className="flex items-start gap-2">
              <code className="flex-1 break-all rounded-md bg-background p-3 font-mono text-xs">
                {client.api_key}
              </code>
              <button
                onClick={() => copy(client.api_key, "key")}
                className="shrink-0 rounded-md border border-border px-3 py-2 text-xs hover:bg-background"
              >
                {copied === "key" ? "Copied!" : "Copy"}
              </button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Live preview</CardTitle></CardHeader>
          <CardContent>
            <iframe
              src={`${appUrl}/widget/${client.id}`}
              className="h-96 w-full rounded-md border border-border"
              title="Widget preview"
            />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Customization</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={save} className="space-y-4">
            <div>
              <label htmlFor="bot_name" className="mb-1 block text-sm font-medium">Bot Name</label>
              <input id="bot_name" className={inputCls}
                value={client.bot_name}
                onChange={(e) => setClient({ ...client, bot_name: e.target.value })} />
            </div>
            <div>
              <label htmlFor="bot_greeting" className="mb-1 block text-sm font-medium">Greeting Message</label>
              <input id="bot_greeting" className={inputCls}
                value={client.bot_greeting}
                onChange={(e) => setClient({ ...client, bot_greeting: e.target.value })} />
            </div>
            <div>
              <label htmlFor="primary_color" className="mb-1 block text-sm font-medium">Primary Color</label>
              <input id="primary_color" type="color"
                className="h-10 w-20 cursor-pointer rounded-md border border-border bg-background p-1"
                value={client.primary_color}
                onChange={(e) => setClient({ ...client, primary_color: e.target.value })} />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="h-10 rounded-md bg-primary px-4 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-50"
            >
              {saving ? "Saving…" : saved ? "Saved!" : "Save Changes"}
            </button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
