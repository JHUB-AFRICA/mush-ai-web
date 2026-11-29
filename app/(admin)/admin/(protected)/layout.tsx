import { redirect } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { getAdminSession } from "@/lib/admin/auth";
import { readStore } from "@/lib/admin/store";

export default async function ProtectedAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");

  const store = await readStore();
  const unreadMessages = store.messages.filter(
    (message) => message.status === "unread",
  ).length;

  return (
    <AdminShell adminEmail={session.email} unreadMessages={unreadMessages}>
      {children}
    </AdminShell>
  );
}
