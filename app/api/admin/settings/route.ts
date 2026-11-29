import { asNumber, asString, fail, handleError, isEmail, ok, readJson } from "@/lib/api";
import { requireAdmin } from "@/lib/admin/api";
import { mutateStore } from "@/lib/admin/store";

export async function PATCH(request: Request): Promise<Response> {
  try {
    const unauthorized = await requireAdmin();
    if (unauthorized) return unauthorized;

    const body = await readJson(request);
    const storeName = asString(body.storeName);
    const supportEmail = asString(body.supportEmail)?.toLowerCase();
    const currency = asString(body.currency)?.toUpperCase();
    const timezone = asString(body.timezone);
    const lowStockThreshold = asNumber(body.lowStockThreshold);

    if (!storeName) return fail("Store name is required");
    if (!supportEmail || !isEmail(supportEmail)) return fail("A valid support email is required");
    if (!currency || currency.length > 4) return fail("Currency is invalid");
    if (!timezone) return fail("Timezone is required");
    if (
      lowStockThreshold === null ||
      !Number.isInteger(lowStockThreshold) ||
      lowStockThreshold < 0
    ) {
      return fail("Low-stock threshold must be a whole number of 0 or more");
    }

    const settings = await mutateStore((store) => {
      store.settings = {
        storeName,
        supportEmail,
        currency,
        timezone,
        lowStockThreshold,
        orderNotifications: body.orderNotifications === true,
        lowStockNotifications: body.lowStockNotifications === true,
        newsletterDigest: body.newsletterDigest === true,
      };
      return store.settings;
    });

    return ok({ settings });
  } catch (error) {
    return handleError(error);
  }
}
