import { revalidatePath } from "next/cache";
import { asNumber, asString, fail, handleError, ok, readJson } from "@/lib/api";
import { requireAdmin } from "@/lib/admin/api";
import { mutateStore } from "@/lib/admin/store";
import type { AdminProduct, AdminProductSpec } from "@/lib/admin/types";

function parseFeatures(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry) => (typeof entry === "string" ? entry.trim() : ""))
    .filter(Boolean)
    .slice(0, 12);
}

function parseSpecs(raw: unknown): AdminProductSpec[] {
  if (!Array.isArray(raw)) return [];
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

export async function POST(request: Request): Promise<Response> {
  try {
    const unauthorized = await requireAdmin();
    if (unauthorized) return unauthorized;

    const body = await readJson(request);
    const name = asString(body.name);
    const category = asString(body.category);
    const unit = asString(body.unit) ?? "Per Unit";
    const price = asNumber(body.price);
    const stock = asNumber(body.stock);
    const status = asString(body.status) ?? "active";
    const badge = asString(body.badge) ?? "New";
    const rawBadgeTone = asString(body.badgeTone) ?? "forest";
    const badgeTone: "forest" | "ember" =
      rawBadgeTone === "ember" ? "ember" : "forest";
    const rawCta = asString(body.cta) ?? "Add to Cart";
    const cta: AdminProduct["cta"] =
      rawCta === "Order Unit" || rawCta === "Book Seat" ? rawCta : "Add to Cart";
    const description = asString(body.description);
    const longDescription = asString(body.longDescription) ?? undefined;
    const features = parseFeatures(body.features);
    const specs = parseSpecs(body.specs);
    const image = asString(body.image) ?? "/images/shop/pumice-grow-kit.jpg";
    const imageAlt = asString(body.imageAlt) ?? name ?? "Product image";
    const customSku = asString(body.sku);

    if (!name) return fail("Product or service name is required");
    if (!category) return fail("Category is required");
    if (price === null || price < 0) return fail("Price must be 0 or greater");
    if (stock === null || !Number.isInteger(stock) || stock < 0) {
      return fail("Stock units must be a whole number of 0 or greater");
    }
    if (status !== "active" && status !== "draft") {
      return fail("Status must be either 'active' or 'draft'");
    }
    if (!isValidImageUrl(image)) {
      return fail("Image must be a valid URL (https://...) or local /images/... path");
    }

    const created = await mutateStore((store) => {
      const slug = name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      let id = slug || `product-${Date.now()}`;
      let counter = 1;
      while (store.products.some((p) => p.id === id)) {
        id = `${slug}-${counter++}`;
      }

      const generatedSku = `SM-${String(store.products.length + 1).padStart(3, "0")}`;
      const sku = customSku || generatedSku;

      const newProduct: AdminProduct = {
        id,
        name,
        category,
        sku,
        unit,
        price,
        stock,
        status: status as "active" | "draft",
        image,
        imageAlt,
        badge,
        badgeTone,
        cta,
        description:
          description ?? `${name} — available directly from SmartMushroom Kenya.`,
        longDescription,
        features,
        specs,
        sales: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      store.products.unshift(newProduct);
      return newProduct;
    });

    revalidatePath("/");
    revalidatePath("/shop");
    revalidatePath(`/shop/${created.id}`);
    revalidatePath("/admin/products");

    return ok({ product: created }, 201);
  } catch (error) {
    return handleError(error);
  }
}
