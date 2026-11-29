import { redirect } from "next/navigation";
import AdminLoginForm from "@/components/admin/AdminLoginForm";
import { getAdminSession } from "@/lib/admin/auth";

export default async function AdminLoginPage() {
  const session = await getAdminSession();
  if (session) redirect("/admin");

  const isDev = process.env.NODE_ENV !== "production";
  return (
    <AdminLoginForm
      demoEmail={process.env.ADMIN_EMAIL ?? "admin@smartmushroom.co.ke"}
      demoPassword={
        isDev ? (process.env.ADMIN_PASSWORD ?? "Smartmushroom123!") : undefined
      }
    />
  );
}
