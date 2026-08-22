import { redirect } from "next/navigation";
import { getAdminUser } from "@/lib/auth";
import { Sidebar } from "@/components/dashboard/Sidebar";

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const user = await getAdminUser();
  if (!user) redirect("/login");

  return (
    <div className="flex min-h-screen">
      <Sidebar email={user.email ?? ""} />
      <main className="flex-1 overflow-x-hidden p-8">{children}</main>
    </div>
  );
}
