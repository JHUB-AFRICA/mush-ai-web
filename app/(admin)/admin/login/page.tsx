import { redirect } from "next/navigation";
import AdminLoginForm from "@/components/admin/AdminLoginForm";
import { getAdminSession } from "@/lib/admin/auth";

export const dynamic = "force-dynamic";

function sanitizeNextPath(raw: string | string[] | undefined): string {
  const candidate = Array.isArray(raw) ? raw[0] : raw;
  if (
    typeof candidate === "string" &&
    candidate.startsWith("/admin") &&
    !candidate.startsWith("//") &&
    !candidate.startsWith("/admin/login")
  ) {
    return candidate;
  }
  return "/admin";
}

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const params = await searchParams;
  const nextPath = sanitizeNextPath(params.next);
  const session = await getAdminSession();
  if (session) redirect(nextPath);

  const isDev = process.env.NODE_ENV !== "production";
  return (
    <AdminLoginForm
      demoEmail={process.env.ADMIN_EMAIL ?? "admin@smartmushroom.co.ke"}
      demoPassword={
        isDev ? (process.env.ADMIN_PASSWORD ?? "Smartmushroom123!") : undefined
      }
      nextPath={nextPath}
    />
  );
}
