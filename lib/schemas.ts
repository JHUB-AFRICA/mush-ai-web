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
