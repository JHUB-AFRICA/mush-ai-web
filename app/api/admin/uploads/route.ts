import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { fail, handleError, ok } from "@/lib/api";
import { requireAdmin } from "@/lib/admin/api";

const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/avif": ".avif",
};

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(request: Request): Promise<Response> {
  try {
    const unauthorized = await requireAdmin();
    if (unauthorized) return unauthorized;

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return fail("Please choose an image file to upload.");
    }

    const ext = ALLOWED_TYPES[file.type.toLowerCase()];
    if (!ext) {
      return fail("Unsupported image format. Please upload a JPG, PNG, WebP, GIF, or AVIF image.");
    }

    if (file.size === 0) {
      return fail("The uploaded image file is empty.");
    }

    if (file.size > MAX_BYTES) {
      return fail("Image file is too large. Maximum allowed size is 5 MB.");
    }

    const baseName = file.name
      .replace(/\.[^.]+$/, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 40);

    const filename = `${baseName || "product"}-${randomUUID().slice(0, 8)}${ext}`;
    const targetDir = path.join(process.cwd(), "public", "images", "shop");
    await mkdir(targetDir, { recursive: true });

    const buffer = Buffer.from(await file.arrayBuffer());
    await writeFile(path.join(targetDir, filename), buffer);

    return ok({ url: `/images/shop/${filename}` }, 201);
  } catch (error) {
    return handleError(error);
  }
}
