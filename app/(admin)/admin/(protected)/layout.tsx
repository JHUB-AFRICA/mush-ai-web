import { redirect } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { getAdminSession } from "@/lib/admin/auth";
import { buildAdminNotifications } from "@/lib/admin/notifications";
import { readStore } from "@/lib/admin/store";

export const dynamic = "force-dynamic";

export default async function ProtectedAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");

  const store = await readStore();
  const unreadMessagesCount = store.messages.filter(
    (m) => m.status === "unread",
  ).length;
  const notifications = buildAdminNotifications(store).slice(0, 20);

  return (
    <AdminShell
      adminEmail={session.email}
      unreadMessages={unreadMessagesCount}
      notifications={notifications}
    >
      {children}
    </AdminShell>
  );
}
