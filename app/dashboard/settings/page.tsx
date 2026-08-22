import { getAdminUser } from "@/lib/auth";

export default async function SettingsPage() {
  const user = await getAdminUser();

  return (
    <div className="mx-auto max-w-lg">
      <h1 className="mb-6 text-2xl font-semibold">Settings</h1>
      <div className="rounded-lg border border-border bg-surface p-6 text-sm">
        <p className="mb-1 font-medium">Admin account</p>
        <p className="text-muted">{user?.email}</p>
      </div>
    </div>
  );
}
