"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface Client {
  id: string;
  name: string;
  email: string;
  plan: string;
  is_active: boolean;
  created_at: string;
  document_count: number;
  message_count: number;
}

export default function OverviewPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/clients")
      .then((r) => (r.ok ? r.json() : []))
      .then(setClients)
      .finally(() => setLoading(false));
  }, []);

  const totalDocs = clients.reduce((s, c) => s + c.document_count, 0);
  const totalMsgs = clients.reduce((s, c) => s + c.message_count, 0);

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="mb-6 text-2xl font-semibold">Overview</h1>

      <div className="mb-8 grid grid-cols-3 gap-4">
        <Card>
          <CardHeader><CardTitle className="text-muted text-sm font-normal">Clients</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-semibold">{loading ? "—" : clients.length}</p></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-muted text-sm font-normal">Documents</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-semibold">{loading ? "—" : totalDocs}</p></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-muted text-sm font-normal">Messages</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-semibold">{loading ? "—" : totalMsgs}</p></CardContent>
        </Card>
      </div>

      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-medium">Recent clients</h2>
        <Link href="/dashboard/clients/new" className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-hover">
          Add Client
        </Link>
      </div>
      <Card>
        <table className="w-full text-sm">
          <tbody className="divide-y divide-border">
            {clients.slice(0, 5).map((c) => (
              <tr key={c.id} className="hover:bg-background/50">
                <td className="px-5 py-3">
                  <Link href={`/dashboard/clients/${c.id}`} className="font-medium hover:text-primary">
                    {c.name}
                  </Link>
                </td>
                <td className="px-5 py-3 text-muted">{c.email}</td>
                <td className="px-5 py-3"><Badge variant={c.is_active ? "success" : "warning"}>{c.plan}</Badge></td>
                <td className="px-5 py-3 text-right text-muted">{c.message_count} msgs</td>
              </tr>
            ))}
            {!loading && clients.length === 0 && (
              <tr><td className="px-5 py-8 text-center text-muted" colSpan={4}>No clients yet.</td></tr>
            )}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
