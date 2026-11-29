import { ok } from "@/lib/api";
import { clearAdminSession } from "@/lib/admin/auth";

export async function POST(): Promise<Response> {
  await clearAdminSession();
  return ok({ signedOut: true });
}
