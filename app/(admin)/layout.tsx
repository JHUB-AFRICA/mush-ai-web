import { AdminToastProvider } from "@/components/admin/AdminToast";

export default function AdminRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AdminToastProvider>
      <div className="min-h-screen bg-background">{children}</div>
    </AdminToastProvider>
  );
}
