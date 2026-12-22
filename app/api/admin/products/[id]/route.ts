import { revalidatePath } from "next/cache";
import { asNumber, asString, fail, handleError, ok, readJson } from "@/lib/api";
import { requireAdmin } from "@/lib/admin/api";
import { mutateStore } from "@/lib/admin/store";
import type { AdminProduct, AdminProductSpec } from "@/lib/admin/types";
import { sendAdminLowStockAlert } from "@/lib/outgoing-messages";

function parseFeatures(raw: unknown): string[] | null {
  if (!Array.isArray(raw)) return null;
  return raw
    .map((entry) => (typeof entry === "string" ? entry.trim() : ""))
    .filter(Boolean)
    .slice(0, 12);
}

function parseSpecs(raw: unknown): AdminProductSpec[] | null {
  if (!Array.isArray(raw)) return null;
  return raw
    .map((entry) => {
      if (!entry || typeof entry !== "object") return null;
      const item = entry as { label?: unknown; value?: unknown };
      const label = typeof item.label === "string" ? item.label.trim() : "";
      const value = typeof item.value === "string" ? item.value.trim() : "";
      if (!label || !value) return null;
      return { label, value };
    })
    .filter((entry): entry is AdminProductSpec => entry !== null)
    .slice(0, 15);
}

function isValidImageUrl(url: string): boolean {
  if (url.startsWith("/")) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  try {
    const unauthorized = await requireAdmin();
    if (unauthorized) return unauthorized;

    const { id } = await params;
    const body = await readJson(request);

    const name = asString(body.name);
    const category = asString(body.category);
    const sku = asString(body.sku);
    const unit = asString(body.unit);
    const price = asNumber(body.price);
    const stock = asNumber(body.stock);
    const status = asString(body.status);
    const badge = asString(body.badge);
    const badgeTone = asString(body.badgeTone);
    const cta = asString(body.cta);
    const description = asString(body.description);
    const hasLongDescription = Object.prototype.hasOwnProperty.call(
      body,
      "longDescription",
    );
    const longDescription = asString(body.longDescription);
    const image = asString(body.image);
    const imageAlt = asString(body.imageAlt);
    const features = parseFeatures(body.features);
    const specs = parseSpecs(body.specs);

    if (price !== null && price < 0) return fail("Price cannot be negative");
    if (stock !== null && (!Number.isInteger(stock) || stock < 0)) {
      return fail("Stock must be a whole number of 0 or more");
    }
    if (status !== null && status !== "active" && status !== "draft") {
      return fail("Invalid product status");
    }
    if (image !== null && !isValidImageUrl(image)) {
      return fail("Image must be a valid URL (https://...) or local /images/... path");
    }

    let stockDroppedToLow = false;

    const product = await mutateStore((store) => {
      const target = store.products.find((entry) => entry.id === id);
      if (!target) return null;
      const previousStock = target.stock;
      const threshold = store.settings.lowStockThreshold ?? 10;
      if (name !== null) target.name = name;
      if (category !== null) target.category = category;
      if (sku !== null) target.sku = sku;
      if (unit !== null) target.unit = unit;
      if (price !== null) target.price = price;
      if (stock !== null) {
        target.stock = stock;
        if (stock <= threshold && previousStock > threshold) {
          stockDroppedToLow = true;
        }
      }
      if (status !== null) target.status = status;
      if (badge !== null) target.badge = badge;
      if (badgeTone === "forest" || badgeTone === "ember") {
        target.badgeTone = badgeTone;
      }
      if (cta === "Add to Cart" || cta === "Order Unit" || cta === "Book Seat") {
        target.cta = cta as AdminProduct["cta"];
      }
      if (description !== null) target.description = description;
      if (hasLongDescription) target.longDescription = longDescription ?? undefined;
      if (image !== null) target.image = image;
      if (imageAlt !== null) target.imageAlt = imageAlt;
      if (features !== null) target.features = features;
      if (specs !== null) target.specs = specs;
      target.updatedAt = new Date().toISOString();
      return target;
    });

    if (!product) return fail("Product not found", 404);

    if (stockDroppedToLow) {
      const requestOrigin = new URL(request.url).origin;
      void sendAdminLowStockAlert({ product, requestOrigin }).catch((err) => {
        console.warn("[admin/products] Low-stock alert failed:", (err as Error)?.message);
      });
    }

    revalidatePath("/");
    revalidatePath("/shop");
    revalidatePath(`/shop/${id}`);
    revalidatePath("/admin/products");

    return ok({ product });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  try {
    const unauthorized = await requireAdmin();
    if (unauthorized) return unauthorized;

    const { id } = await params;
    const removed = await mutateStore((store) => {
      const before = store.products.length;
      store.products = store.products.filter((entry) => entry.id !== id);
      return store.products.length < before;
    });

    if (!removed) return fail("Product not found", 404);

    revalidatePath("/");
    revalidatePath("/shop");
    revalidatePath(`/shop/${id}`);
    revalidatePath("/admin/products");

    return ok({ deleted: true });
  } catch (error) {
    return handleError(error);
  }
}
