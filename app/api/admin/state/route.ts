import { ok } from "@/lib/api";
import { requireAdmin } from "@/lib/admin/api";
import { getAdminView } from "@/lib/admin/store";

export async function GET(): Promise<Response> {
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;

  const view = await getAdminView();
  return ok(view);
}
