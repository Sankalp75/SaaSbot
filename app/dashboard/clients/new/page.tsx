"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function NewClientPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    email: "",
    bot_name: "Assistant",
    bot_greeting: "Hi! How can I help you today?",
    primary_color: "#6366f1",
    plan: "starter",
  });

  function set<K extends keyof typeof form>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await fetch("/api/clients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Failed to create client");
      setLoading(false);
      return;
    }
    const client = await res.json();
    router.push(`/dashboard/clients/${client.id}/documents`);
  }

  const inputCls =
    "h-10 w-full rounded-md border border-border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

  return (
    <div className="mx-auto max-w-lg">
      <h1 className="mb-6 text-2xl font-semibold">Onboard new client</h1>
      <form onSubmit={handleSubmit} className="space-y-4 rounded-lg border border-border bg-surface p-6">
        <div>
          <label htmlFor="name" className="mb-1 block text-sm font-medium">Client Name</label>
          <input id="name" className={inputCls} value={form.name}
            onChange={(e) => set("name", e.target.value)} required />
        </div>
        <div>
          <label htmlFor="email" className="mb-1 block text-sm font-medium">Email</label>
          <input id="email" type="email" className={inputCls} value={form.email}
            onChange={(e) => set("email", e.target.value)} required />
        </div>
        <div>
          <label htmlFor="bot_name" className="mb-1 block text-sm font-medium">Bot Name</label>
          <input id="bot_name" className={inputCls} value={form.bot_name}
            onChange={(e) => set("bot_name", e.target.value)} required />
        </div>
        <div>
          <label htmlFor="bot_greeting" className="mb-1 block text-sm font-medium">Bot Greeting Message</label>
          <input id="bot_greeting" className={inputCls} value={form.bot_greeting}
            onChange={(e) => set("bot_greeting", e.target.value)} required />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="primary_color" className="mb-1 block text-sm font-medium">Primary Color</label>
            <input id="primary_color" type="color" className="h-10 w-full cursor-pointer rounded-md border border-border bg-background p-1"
              value={form.primary_color} onChange={(e) => set("primary_color", e.target.value)} />
          </div>
          <div>
            <label htmlFor="plan" className="mb-1 block text-sm font-medium">Plan</label>
            <select id="plan" className={inputCls} value={form.plan} onChange={(e) => set("plan", e.target.value)}>
              <option value="starter">starter</option>
              <option value="pro">pro</option>
              <option value="enterprise">enterprise</option>
            </select>
          </div>
        </div>
        {error && <p className="text-sm text-red-400">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="h-10 rounded-md bg-primary px-4 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-50"
        >
          {loading ? "Creating..." : "Create Client"}
        </button>
      </form>
    </div>
  );
}
