import { asNumber, asString, fail, handleError, ok, readJson } from "@/lib/api";
import { requireAdmin } from "@/lib/admin/api";
import { mutateStore } from "@/lib/admin/store";
import type { AdminProduct } from "@/lib/admin/types";

export async function POST(request: Request): Promise<Response> {
  try {
    const unauthorized = await requireAdmin();
    if (unauthorized) return unauthorized;

    const body = await readJson(request);
    const name = asString(body.name);
    const category = asString(body.category);
    const price = asNumber(body.price);
    const stock = asNumber(body.stock);
    const status = asString(body.status) ?? "active";
    const badge = asString(body.badge) ?? "New";
    const badgeTone = (asString(body.badgeTone) ?? "forest") as "forest" | "ember";
    const image = asString(body.image) ?? "/images/product/pumice-1.jpg";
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
        price,
        stock,
        status: status as "active" | "draft",
        image,
        imageAlt,
        badge,
        badgeTone,
        sales: 0,
        createdAt: new Date().toISOString(),
      };

      store.products.unshift(newProduct);
      return newProduct;
    });

    return ok({ product: created }, 201);
  } catch (error) {
    return handleError(error);
  }
}
