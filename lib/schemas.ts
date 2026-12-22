import { z } from "zod";
import { validateKenyanPhone } from "./validation";

export const checkoutShippingSchema = z
  .object({
    firstName: z
      .string()
      .trim()
      .min(1, "First name is required.")
      .min(2, "First name must be at least 2 characters."),
    lastName: z
      .string()
      .trim()
      .min(1, "Last name is required.")
      .min(2, "Last name must be at least 2 characters."),
    phone: z
      .string()
      .trim()
      .min(1, "Phone number is required.")
      .superRefine((val, ctx) => {
        const check = validateKenyanPhone(val);
        if (!check.isValid) {
          ctx.addIssue({
            code: "custom",
            message:
              check.error ??
              "Please enter a valid Kenyan phone number (e.g. 0712 345 678).",
          });
        }
      }),
    email: z
      .string()
      .trim()
      .min(1, "Email address is required.")
      .email("Please enter a valid email address (e.g. name@example.com)."),
    pickupOption: z.enum(["jkuat", "delivery"], {
      message: "Please choose a collection or delivery method.",
    }),
    county: z.string().trim(),
    town: z.string().trim(),
    address: z.string().trim(),
  })
  .superRefine((data, ctx) => {
    if (data.pickupOption === "delivery") {
      if (!data.county) {
        ctx.addIssue({
          code: "custom",
          path: ["county"],
          message: "Please select your delivery county.",
        });
      }
      if (!data.town) {
        ctx.addIssue({
          code: "custom",
          path: ["town"],
          message: "Please enter your town or delivery area.",
        });
      }
      if (!data.address) {
        ctx.addIssue({
          code: "custom",
          path: ["address"],
          message: "Please enter your street, building, or house address.",
        });
      }
    }
  });

export type CheckoutShippingInput = z.infer<typeof checkoutShippingSchema>;

export const contactFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Full name is required.")
    .min(2, "Full name must be at least 2 characters.")
    .max(120, "Full name must be 120 characters or fewer."),
  email: z
    .string()
    .trim()
    .min(1, "Email address is required.")
    .email("Please enter a valid email address (e.g. name@example.com)."),
  subject: z.string().trim().min(1, "Please select a subject."),
  message: z
    .string()
    .trim()
    .min(1, "Message is required.")
    .min(10, "Please enter at least 10 characters so we can assist you.")
    .max(5000, "Message must be 5,000 characters or fewer."),
});

export type ContactFormInput = z.infer<typeof contactFormSchema>;

export const newsletterSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email address is required.")
    .email("Please enter a valid email address."),
});

export type NewsletterInput = z.infer<typeof newsletterSchema>;

export const productReviewSchema = z.object({
  author: z
    .string()
    .trim()
    .min(2, "Your name must be at least 2 characters.")
    .max(80, "Name must be 80 characters or fewer."),
  location: z
    .string()
    .trim()
    .max(100, "Location must be 100 characters or fewer.")
    .optional()
    .default(""),
  rating: z.coerce
    .number()
    .int("Rating must be a whole number.")
    .min(1, "Rating must be between 1 and 5.")
    .max(5, "Rating must be between 1 and 5."),
  title: z
    .string()
    .trim()
    .min(3, "Headline must be at least 3 characters.")
    .max(120, "Headline must be 120 characters or fewer."),
  body: z
    .string()
    .trim()
    .min(10, "Please write at least 10 characters in your review.")
    .max(2000, "Review must be 2,000 characters or fewer."),
});

export type ProductReviewInput = z.infer<typeof productReviewSchema>;

export const mpesaPhoneSchema = z.object({
  phone: z
    .string()
    .trim()
    .min(1, "M-Pesa phone number is required.")
    .superRefine((val, ctx) => {
      const check = validateKenyanPhone(val);
      if (!check.isValid) {
        ctx.addIssue({
          code: "custom",
          message:
            check.error ??
            "Enter a valid Kenyan M-Pesa number (e.g. 0712 345 678).",
        });
      }
    }),
});

export const adminLoginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Admin email is required.")
    .email("Please enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export type AdminLoginInput = z.infer<typeof adminLoginSchema>;

export const adminSettingsSchema = z.object({
  storeName: z
    .string()
    .trim()
    .min(2, "Store name must be at least 2 characters.")
    .max(100, "Store name must be 100 characters or fewer."),
  supportEmail: z
    .string()
    .trim()
    .min(1, "Support email is required.")
    .email("Please enter a valid support email address."),
  currency: z
    .string()
    .trim()
    .min(3, "Currency must be a 3-letter ISO code (e.g. KES).")
    .max(4, "Currency code must be 3–4 characters."),
  timezone: z.string().trim().min(2, "Timezone is required."),
  lowStockThreshold: z.coerce
    .number()
    .int("Threshold must be a whole number.")
    .min(0, "Threshold cannot be negative.")
    .max(10000, "Threshold is too high."),
  orderNotifications: z.boolean(),
  lowStockNotifications: z.boolean(),
  newsletterDigest: z.boolean(),
});

export type AdminSettingsInput = z.infer<typeof adminSettingsSchema>;

export const adminAccountSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Admin email is required.")
    .email("Please enter a valid email address."),
  currentPassword: z
    .string()
    .min(1, "Enter your current password to confirm changes."),
  newPassword: z
    .string()
    .optional()
    .refine((val) => !val || val.length >= 8, {
      message: "New password must be at least 8 characters.",
    }),
});

export type AdminAccountInput = z.infer<typeof adminAccountSchema>;

export const adminInviteSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email address is required.")
    .email("Please enter a valid email address for the new admin."),
  name: z
    .string()
    .trim()
    .max(100, "Name must be 100 characters or fewer.")
    .optional(),
  temporaryPassword: z
    .string()
    .optional()
    .refine((val) => !val || val.length >= 8, {
      message: "Temporary password must be at least 8 characters.",
    }),
});

export type AdminInviteInput = z.infer<typeof adminInviteSchema>;

export const adminProductSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Product name must be at least 2 characters.")
    .max(120, "Product name must be 120 characters or fewer."),
  category: z.string().trim().min(1, "Category is required."),
  sku: z
    .string()
    .trim()
    .min(2, "SKU must be at least 2 characters.")
    .max(40, "SKU must be 40 characters or fewer."),
  unit: z.string().trim().min(1, "Unit label is required (e.g. Per 1kg Bag)."),
  price: z.coerce
    .number()
    .min(0, "Price cannot be negative.")
    .max(10_000_000, "Price is out of range."),
  stock: z.coerce
    .number()
    .int("Stock must be a whole number.")
    .min(0, "Stock cannot be negative."),
  status: z.enum(["active", "draft"]),
  badge: z.string().trim().max(40, "Badge must be 40 characters or fewer.").optional().default(""),
  badgeTone: z.enum(["forest", "ember"]).optional().default("forest"),
  cta: z.enum(["Add to Cart", "Order Unit", "Book Seat"]).optional().default("Add to Cart"),
  description: z
    .string()
    .trim()
    .min(5, "Short description must be at least 5 characters.")
    .max(600, "Short description must be 600 characters or fewer."),
  longDescription: z.string().trim().max(4000).optional(),
  image: z
    .string()
    .trim()
    .min(1, "Product image URL or path is required.")
    .refine(
      (url) =>
        url.startsWith("/") ||
        url.startsWith("https://") ||
        url.startsWith("http://"),
      { message: "Image must be a valid URL (https://...) or /images/... path." },
    ),
  imageAlt: z.string().trim().max(160).optional().default(""),
});

export type AdminProductInput = z.infer<typeof adminProductSchema>;

export const adminReviewSchema = z.object({
  customerName: z
    .string()
    .trim()
    .min(2, "Customer name must be at least 2 characters.")
    .max(80, "Customer name must be 80 characters or fewer."),
  customerEmail: z
    .string()
    .trim()
    .optional()
    .refine((val) => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), {
      message: "Enter a valid customer email address.",
    }),
  productName: z
    .string()
    .trim()
    .min(2, "Product name is required.")
    .max(120, "Product name must be 120 characters or fewer."),
  rating: z.coerce
    .number()
    .int()
    .min(1, "Rating must be between 1 and 5.")
    .max(5, "Rating must be between 1 and 5."),
  comment: z
    .string()
    .trim()
    .min(10, "Review comment must be at least 10 characters.")
    .max(2000, "Review comment must be 2,000 characters or fewer."),
});

export type AdminReviewInput = z.infer<typeof adminReviewSchema>;

export const adminTestTemplateSchema = z
  .object({
    email: z
      .string()
      .trim()
      .optional()
      .refine((val) => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), {
        message: "Please enter a valid test email address.",
      }),
    phone: z
      .string()
      .trim()
      .optional()
      .refine(
        (val) => {
          if (!val) return true;
          const digits = val.replace(/\D/g, "");
          return digits.length >= 9 && digits.length <= 15;
        },
        { message: "Please enter a valid WhatsApp phone number." },
      ),
  })
  .refine((data) => Boolean(data.email || data.phone), {
    message: "Provide at least an email address or a WhatsApp number.",
    path: ["email"],
  });

export const adminNewsletterCampaignSchema = z
  .object({
    mode: z.enum(["compose", "upload"]),
    subject: z
      .string()
      .trim()
      .min(3, "Subject line must be at least 3 characters.")
      .max(180, "Subject line must be 180 characters or fewer."),
    previewText: z.string().trim().max(240).optional(),
    body: z.string().trim().optional(),
    htmlContent: z.string().trim().optional(),
    ctaLabel: z.string().trim().max(60).optional(),
    ctaUrl: z
      .string()
      .trim()
      .optional()
      .refine(
        (val) =>
          !val ||
          val.startsWith("https://") ||
          val.startsWith("http://") ||
          val.startsWith("/"),
        { message: "Button link must start with https://, http://, or /." },
      ),
    audience: z.enum(["active", "selected", "test"]),
    testEmail: z
      .string()
      .trim()
      .optional()
      .refine((val) => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), {
        message: "Enter a valid test recipient email address.",
      }),
    selectedIds: z.array(z.string()).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.mode === "compose" && (!data.body || data.body.length < 10)) {
      ctx.addIssue({
        code: "custom",
        path: ["body"],
        message: "Newsletter body must be at least 10 characters.",
      });
    }
    if (data.mode === "upload" && (!data.htmlContent || data.htmlContent.length < 10)) {
      ctx.addIssue({
        code: "custom",
        path: ["htmlContent"],
        message: "Please upload a newsletter file before sending.",
      });
    }
    if (data.audience === "test" && !data.testEmail) {
      ctx.addIssue({
        code: "custom",
        path: ["testEmail"],
        message: "Enter a test email address when using Test audience.",
      });
    }
    if (
      data.audience === "selected" &&
      (!data.selectedIds || data.selectedIds.length === 0)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["selectedIds"],
        message: "Select at least one subscriber.",
      });
    }
  });

export const adminMpesaCodeSchema = z.object({
  transactionCode: z
    .string()
    .trim()
    .min(6, "Enter a valid M-Pesa transaction code (e.g. SJL8K4P9QW)."),
});

export function extractFieldErrors<K extends string>(
  error: z.ZodError,
): Partial<Record<K, string>> {
  const fieldErrors: Partial<Record<K, string>> = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !fieldErrors[key as K]) {
      fieldErrors[key as K] = issue.message;
    }
  }
  return fieldErrors;
}
