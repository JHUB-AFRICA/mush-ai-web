import { asNumber, asString, fail, handleError, ok, readJson } from "@/lib/api";
import { requireAdmin } from "@/lib/admin/api";
import { mutateStore } from "@/lib/admin/store";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  try {
    const unauthorized = await requireAdmin();
    if (unauthorized) return unauthorized;

    const { id } = await params;
    const body = await readJson(request);
    const price = asNumber(body.price);
    const stock = asNumber(body.stock);
    const status = asString(body.status);

    if (price !== null && price < 0) return fail("Price cannot be negative");
    if (stock !== null && (!Number.isInteger(stock) || stock < 0)) {
      return fail("Stock must be a whole number of 0 or more");
    }
    if (status !== null && status !== "active" && status !== "draft") {
      return fail("Invalid product status");
    }

    const product = await mutateStore((store) => {
      const target = store.products.find((entry) => entry.id === id);
      if (!target) return null;
      if (price !== null) target.price = price;
      if (stock !== null) target.stock = stock;
      if (status !== null) target.status = status;
      return target;
    });

    if (!product) return fail("Product not found", 404);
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
    return ok({ deleted: true });
  } catch (error) {
    return handleError(error);
  }
}

