import { fail, handleError, ok, readJson } from "@/lib/api";
import { requireAdmin } from "@/lib/admin/api";
import { mutateStore } from "@/lib/admin/store";
import { adminSettingsSchema } from "@/lib/schemas";

export async function PATCH(request: Request): Promise<Response> {
  try {
    const unauthorized = await requireAdmin();
    if (unauthorized) return unauthorized;

    const body = await readJson(request);
    const parsed = adminSettingsSchema.safeParse({
      storeName: typeof body.storeName === "string" ? body.storeName : "",
      supportEmail: typeof body.supportEmail === "string" ? body.supportEmail : "",
      currency: typeof body.currency === "string" ? body.currency : "",
      timezone: typeof body.timezone === "string" ? body.timezone : "",
      lowStockThreshold: body.lowStockThreshold,
      orderNotifications: body.orderNotifications === true,
      lowStockNotifications: body.lowStockNotifications === true,
      newsletterDigest: body.newsletterDigest === true,
    });

    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid store settings");
    }

    const settings = await mutateStore((store) => {
      store.settings = {
        storeName: parsed.data.storeName,
        supportEmail: parsed.data.supportEmail.toLowerCase(),
        currency: parsed.data.currency.toUpperCase(),
        timezone: parsed.data.timezone,
        lowStockThreshold: parsed.data.lowStockThreshold,
        orderNotifications: parsed.data.orderNotifications,
        lowStockNotifications: parsed.data.lowStockNotifications,
        newsletterDigest: parsed.data.newsletterDigest,
      };
      return store.settings;
    });

    return ok({ settings });
  } catch (error) {
    return handleError(error);
  }
}
