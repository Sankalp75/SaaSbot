"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface Client {
  id: string;
  name: string;
  email: string;
  api_key: string;
  bot_name: string;
  bot_greeting: string;
  primary_color: string;
  plan: string;
  is_active: boolean;
  created_at: string;
}

export default function ClientDetailPage() {
  const { clientId } = useParams<{ clientId: string }>();
  const router = useRouter();
  const [client, setClient] = useState<Client | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/clients/${clientId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then(setClient)
      .finally(() => setLoading(false));
  }, [clientId]);

  async function toggleActive() {
    if (!client) return;
    const res = await fetch(`/api/clients/${clientId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: !client.is_active }),
    });
    if (res.ok) setClient(await res.json());
  }

  async function deleteClient() {
    if (!client || !confirm(`Delete ${client.name} and all its documents?`)) return;
    const res = await fetch(`/api/clients/${clientId}`, { method: "DELETE" });
    if (res.ok) router.push("/dashboard/clients");
  }

  if (loading) return <p className="text-muted">Loading…</p>;
  if (!client) return <p className="text-red-400">Client not found.</p>;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">{client.name}</h1>
          <p className="text-sm text-muted">{client.email}</p>
        </div>
        <Badge variant={client.is_active ? "success" : "error"}>
          {client.is_active ? "active" : "inactive"}
        </Badge>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-4">
        <Link href={`/dashboard/clients/${client.id}/documents`}
          className="rounded-lg border border-border bg-surface p-5 hover:border-primary">
          <p className="font-medium">Documents</p>
          <p className="text-sm text-muted">Upload and manage the knowledge base</p>
        </Link>
        <Link href={`/dashboard/clients/${client.id}/widget`}
          className="rounded-lg border border-border bg-surface p-5 hover:border-primary">
          <p className="font-medium">Widget</p>
          <p className="text-sm text-muted">Get the embed code and customize</p>
        </Link>
      </div>

      <Card className="mb-6">
        <CardHeader><CardTitle>API Key</CardTitle></CardHeader>
        <CardContent>
          <code className="block break-all rounded-md bg-background p-3 font-mono text-sm">
            {client.api_key}
          </code>
        </CardContent>
      </Card>

      <Card className="mb-6">
        <CardHeader><CardTitle>Bot configuration</CardTitle></CardHeader>
        <CardContent className="space-y-1 text-sm">
          <p><span className="text-muted">Bot name:</span> {client.bot_name}</p>
          <p><span className="text-muted">Greeting:</span> {client.bot_greeting}</p>
          <p className="flex items-center gap-2">
            <span className="text-muted">Primary color:</span>
            <span className="inline-block h-4 w-4 rounded" style={{ background: client.primary_color }} />
            <code className="font-mono">{client.primary_color}</code>
          </p>
          <p><span className="text-muted">Plan:</span> {client.plan}</p>
        </CardContent>
      </Card>

      <div className="flex gap-3">
        <button onClick={toggleActive}
          className="rounded-md border border-border px-4 py-2 text-sm hover:bg-background">
          {client.is_active ? "Deactivate" : "Activate"}
        </button>
        <button onClick={deleteClient}
          className="rounded-md bg-red-500/15 px-4 py-2 text-sm text-red-400 hover:bg-red-500/25">
          Delete Client
        </button>
      </div>
    </div>
  );
}
