"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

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

export default function ClientsPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/clients")
      .then((r) => (r.ok ? r.json() : []))
      .then(setClients)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Clients</h1>
        <Link
          href="/dashboard/clients/new"
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover"
        >
          Add Client
        </Link>
      </div>

      <Card>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs uppercase text-muted">
              <th className="px-5 py-3 font-medium">Name</th>
              <th className="px-5 py-3 font-medium">Email</th>
              <th className="px-5 py-3 font-medium">Plan</th>
              <th className="px-5 py-3 font-medium">Status</th>
              <th className="px-5 py-3 font-medium">Docs</th>
              <th className="px-5 py-3 font-medium">Messages</th>
              <th className="px-5 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {clients.map((c) => (
              <tr key={c.id} className="hover:bg-background/50">
                <td className="px-5 py-3 font-medium">{c.name}</td>
                <td className="px-5 py-3 text-muted">{c.email}</td>
                <td className="px-5 py-3"><Badge>{c.plan}</Badge></td>
                <td className="px-5 py-3">
                  <Badge variant={c.is_active ? "success" : "error"}>
                    {c.is_active ? "active" : "inactive"}
                  </Badge>
                </td>
                <td className="px-5 py-3">{c.document_count}</td>
                <td className="px-5 py-3">{c.message_count}</td>
                <td className="px-5 py-3 text-right">
                  <Link href={`/dashboard/clients/${c.id}`} className="text-primary hover:underline">
                    View
                  </Link>
                </td>
              </tr>
            ))}
            {!loading && clients.length === 0 && (
              <tr><td colSpan={7} className="px-5 py-8 text-center text-muted">No clients yet.</td></tr>
            )}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
