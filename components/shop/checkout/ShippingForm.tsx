"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Truck,
  AlertCircle,
  MapPin,
  Clock,
  ShieldCheck,
  Info,
} from "lucide-react";
import type { ShippingDetails } from "@/lib/checkout";
import CustomSelect from "@/components/ui/CustomSelect";
import { validateKenyanPhone, sanitizePhoneInput } from "@/lib/validation";
import { checkoutShippingSchema, extractFieldErrors } from "@/lib/schemas";

interface ShippingFormProps {
  onSubmit: (data: ShippingDetails) => void;
}

type CheckoutField =
  | "firstName"
  | "lastName"
  | "phone"
  | "email"
  | "county"
  | "town"
  | "address";

export default function ShippingForm({ onSubmit }: ShippingFormProps) {
  const [formData, setFormData] = useState<ShippingDetails>({
    firstName: "",
    lastName: "",
    phone: "",
    email: "",
    county: "",
    town: "",
    address: "",
    pickupOption: "jkuat",
  });

  const [errors, setErrors] = useState<Partial<Record<CheckoutField, string>>>(
    {},
  );
  const [touched, setTouched] = useState<
    Partial<Record<CheckoutField, boolean>>
  >({});
  const [formBannerError, setFormBannerError] = useState("");

  const counties = [
    "Nairobi",
    "Kiambu",
    "Nakuru",
    "Mombasa",
    "Kisumu",
    "Uasin Gishu",
    "Machakos",
    "Kajiado",
    "Meru",
    "Nyeri",
    "Other",
  ];

  const validateSingleField = (
    field: CheckoutField,
    nextData: ShippingDetails,
  ) => {
    const parsed = checkoutShippingSchema.safeParse(nextData);
    if (parsed.success) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
      return;
    }
    const allErrors = extractFieldErrors<CheckoutField>(parsed.error);
    setErrors((prev) => ({ ...prev, [field]: allErrors[field] }));
  };

  const handleBlur = (field: CheckoutField) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    validateSingleField(field, formData);
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;

    let sanitizedValue = value;
    if (name === "phone") {
      sanitizedValue = sanitizePhoneInput(value);
    }

    const nextData = {
      ...formData,
      [name]: sanitizedValue,
    } as ShippingDetails;

    setFormData(nextData);
    setFormBannerError("");

    if (name === "pickupOption" && value === "jkuat") {
      setErrors((prev) => ({
        ...prev,
        county: undefined,
        town: undefined,
        address: undefined,
      }));
      return;
    }

    const field = name as CheckoutField;
    if (touched[field]) {
      validateSingleField(field, nextData);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormBannerError("");

    const isDelivery = formData.pickupOption === "delivery";
    setTouched({
      firstName: true,
      lastName: true,
      phone: true,
      email: true,
      county: isDelivery,
      town: isDelivery,
      address: isDelivery,
    });

    const parsed = checkoutShippingSchema.safeParse(formData);
    if (!parsed.success) {
      const fieldErrors = extractFieldErrors<CheckoutField>(parsed.error);
      setErrors(fieldErrors);
      setFormBannerError(
        "Please fill in all required fields marked with * before continuing.",
      );
      return;
    }

    setErrors({});
    const phoneResult = validateKenyanPhone(parsed.data.phone);

    const finalPayload: ShippingDetails = {
      ...parsed.data,
      phone: phoneResult.normalizedLocal || parsed.data.phone,
      county: isDelivery ? parsed.data.county : "Kiambu",
      town: isDelivery ? parsed.data.town : "Juja",
      address: isDelivery
        ? parsed.data.address
        : "JHUB Africa, JKUAT Main Campus, Juja (Collection Point)",
    };

    onSubmit(finalPayload);
  };

  const fieldBorder = (field: CheckoutField) =>
    touched[field] && errors[field]
      ? "border-red-500 focus:border-red-500 focus:ring-1 focus:ring-red-200"
      : "border-surface-container-high focus:border-primary focus:ring-1 focus:ring-primary";

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {/* Required Fields Helper Notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-xs text-on-surface">
        <Info size={16} className="mt-0.5 shrink-0 text-primary" />
        <p className="leading-relaxed">
          Fields marked with{" "}
          <span className="font-bold text-red-600" aria-hidden="true">
            *
          </span>{" "}
          <span className="sr-only">an asterisk</span> are required to process
          your order and send your payment receipt.
        </p>
      </div>

      {formBannerError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
        >
          <AlertCircle size={15} className="shrink-0" />
          <span>{formBannerError}</span>
        </div>
      )}

      {/* 1. Customer Contact Details */}
      <div className="rounded-2xl border border-surface-container-high/80 bg-surface-container-lowest p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-headline-sm text-base font-bold text-on-surface flex items-center gap-2">
            <Truck size={18} className="text-primary" />
            Customer Information
          </h2>
          <span className="text-[11px] font-medium text-on-surface-variant">
            <span className="text-red-600 font-bold">*</span> Required fields
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="checkout-firstName"
              className="block text-xs font-medium text-on-surface mb-1"
            >
              First Name <span className="text-red-600">*</span>
            </label>
            <input
              id="checkout-firstName"
              type="text"
              name="firstName"
              value={formData.firstName}
              onChange={handleChange}
              onBlur={() => handleBlur("firstName")}
              required
              aria-invalid={Boolean(touched.firstName && errors.firstName)}
              placeholder="e.g. John"
              className={`w-full rounded-xl border bg-surface-container-lowest px-3 py-2 text-sm text-on-surface outline-none transition-colors ${fieldBorder("firstName")}`}
            />
            {touched.firstName && errors.firstName ? (
              <p className="mt-1 text-xs text-red-600 flex items-center gap-1 font-medium">
                <AlertCircle size={13} />
                {errors.firstName}
              </p>
            ) : (
              <p className="mt-1 text-[11px] text-on-surface-variant">
                Required · Enter the recipient&apos;s first name
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="checkout-lastName"
              className="block text-xs font-medium text-on-surface mb-1"
            >
              Last Name <span className="text-red-600">*</span>
            </label>
            <input
              id="checkout-lastName"
              type="text"
              name="lastName"
              value={formData.lastName}
              onChange={handleChange}
              onBlur={() => handleBlur("lastName")}
              required
              aria-invalid={Boolean(touched.lastName && errors.lastName)}
              placeholder="e.g. Doe"
              className={`w-full rounded-xl border bg-surface-container-lowest px-3 py-2 text-sm text-on-surface outline-none transition-colors ${fieldBorder("lastName")}`}
            />
            {touched.lastName && errors.lastName ? (
              <p className="mt-1 text-xs text-red-600 flex items-center gap-1 font-medium">
                <AlertCircle size={13} />
                {errors.lastName}
              </p>
            ) : (
              <p className="mt-1 text-[11px] text-on-surface-variant">
                Required · Enter the recipient&apos;s surname
              </p>
            )}
          </div>

          {/* Phone Field */}
          <div>
            <label
              htmlFor="checkout-phone"
              className="block text-xs font-medium text-on-surface mb-1"
            >
              Phone Number (M-Pesa) <span className="text-red-600">*</span>
            </label>
            <input
              id="checkout-phone"
              type="tel"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              onBlur={() => handleBlur("phone")}
              placeholder="e.g. 0712 345 678"
              required
              aria-invalid={Boolean(touched.phone && errors.phone)}
              className={`w-full rounded-xl border bg-surface-container-lowest px-3 py-2 text-sm text-on-surface outline-none transition-colors ${fieldBorder("phone")}`}
            />
            {touched.phone && errors.phone ? (
              <p className="mt-1 text-xs text-red-600 flex items-center gap-1 font-medium">
                <AlertCircle size={13} />
                {errors.phone}
              </p>
            ) : (
              <p className="mt-1 text-[11px] text-on-surface-variant">
                Required · Used for M-Pesa STK push and dispatch updates
              </p>
            )}
          </div>

          {/* Email Field */}
          <div>
            <label
              htmlFor="checkout-email"
              className="block text-xs font-medium text-on-surface mb-1"
            >
              Email Address <span className="text-red-600">*</span>
            </label>
            <input
              id="checkout-email"
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              onBlur={() => handleBlur("email")}
              placeholder="e.g. johndoe@gmail.com"
              required
              aria-invalid={Boolean(touched.email && errors.email)}
              className={`w-full rounded-xl border bg-surface-container-lowest px-3 py-2 text-sm text-on-surface outline-none transition-colors ${fieldBorder("email")}`}
            />
            {touched.email && errors.email ? (
              <p className="mt-1 text-xs text-red-600 flex items-center gap-1 font-medium">
                <AlertCircle size={13} />
                {errors.email}
              </p>
            ) : (
              <p className="mt-1 text-[11px] text-on-surface-variant">
                Required · Order confirmation and receipt will be sent here
              </p>
            )}
          </div>
        </div>
      </div>

      {/* 2. Collection Method */}
      <div className="rounded-2xl border border-surface-container-high/80 bg-surface-container-lowest p-5 shadow-sm">
        <h2 className="font-headline-sm text-base font-bold text-on-surface mb-1">
          Collection Method <span className="text-red-600">*</span>
        </h2>
        <p className="mb-4 text-[11px] text-on-surface-variant">
          Choose free pickup at JHUB Africa (JKUAT) or doorstep delivery.
        </p>

        <div className="space-y-3">
          <label
            className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
              formData.pickupOption === "jkuat"
                ? "border-primary bg-primary/5 ring-1 ring-primary/20"
                : "border-surface-container-high hover:border-primary/40"
            }`}
          >
            <input
              type="radio"
              name="pickupOption"
              value="jkuat"
              checked={formData.pickupOption === "jkuat"}
              onChange={handleChange}
              className="mt-0.5 accent-primary"
            />
            <div>
              <p className="text-sm font-semibold text-on-surface">
                Pick up at JHUB Africa, JKUAT
              </p>
              <p className="text-xs text-on-surface-variant mt-0.5">
                Free collection • Cold chain storage available
              </p>
            </div>
          </label>

          <label
            className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
              formData.pickupOption === "delivery"
                ? "border-primary bg-primary/5 ring-1 ring-primary/20"
                : "border-surface-container-high hover:border-primary/40"
            }`}
          >
            <input
              type="radio"
              name="pickupOption"
              value="delivery"
              checked={formData.pickupOption === "delivery"}
              onChange={handleChange}
              className="mt-0.5 accent-primary"
            />
            <div>
              <p className="text-sm font-semibold text-on-surface">Delivery</p>
              <p className="text-xs text-on-surface-variant mt-0.5">
                Dispatch to your doorstep within Nairobi, Kiambu, and surrounding areas
              </p>
            </div>
          </label>
        </div>

        {/* Dynamic Section: JKUAT Pickup Info */}
        {formData.pickupOption === "jkuat" && (
          <div className="mt-4 rounded-xl border border-primary/20 bg-primary/5 p-4 space-y-3 animate-in fade-in duration-200">
            <div className="flex items-start gap-3 text-on-surface">
              <MapPin size={18} className="text-primary shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-sm text-on-surface">Collection Point:</p>
                <p className="text-xs text-on-surface-variant mt-0.5 leading-relaxed">
                  JHUB Africa, JKUAT Main Campus, Juja, Kiambu County
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 text-on-surface pt-2 border-t border-primary/10">
              <Clock size={18} className="text-primary shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-xs text-on-surface">Collection Hours:</p>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  Monday – Friday: 8:00 AM – 5:00 PM
                </p>
              </div>
            </div>

            <p className="text-[11px] font-medium text-emerald-800 pt-1">
              ✓ No address needed for pickup. Just present your Order ID or phone number when collecting.
            </p>
          </div>
        )}

        {/* Dynamic Section: Delivery Destination Details */}
        {formData.pickupOption === "delivery" && (
          <div className="mt-4 pt-4 border-t border-surface-container-high/60 animate-in fade-in duration-200">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-on-surface">
                Delivery Destination
              </p>
              <span className="text-[11px] text-on-surface-variant">
                All delivery fields marked <span className="text-red-600 font-bold">*</span> are required
              </span>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="checkout-county"
                  className="block text-xs font-medium text-on-surface mb-1"
                >
                  County <span className="text-red-600">*</span>
                </label>
                <CustomSelect
                  id="checkout-county"
                  name="county"
                  value={formData.county}
                  placeholder="Select County"
                  invalid={Boolean(touched.county && errors.county)}
                  options={counties.map((county) => ({
                    value: county,
                    label: county,
                  }))}
                  onChange={(nextCounty) => {
                    const nextData: ShippingDetails = {
                      ...formData,
                      county: nextCounty,
                    };
                    setFormData(nextData);
                    setFormBannerError("");
                    setTouched((prev) => ({ ...prev, county: true }));
                    validateSingleField("county", nextData);
                  }}
                  onBlur={() => handleBlur("county")}
                  className="h-[38px] text-sm"
                />
                {touched.county && errors.county ? (
                  <p className="mt-1 text-xs text-red-600 flex items-center gap-1 font-medium">
                    <AlertCircle size={13} />
                    {errors.county}
                  </p>
                ) : (
                  <p className="mt-1 text-[11px] text-on-surface-variant">
                    Required for delivery routing
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="checkout-town"
                  className="block text-xs font-medium text-on-surface mb-1"
                >
                  Town / Area <span className="text-red-600">*</span>
                </label>
                <input
                  id="checkout-town"
                  type="text"
                  name="town"
                  value={formData.town}
                  onChange={handleChange}
                  onBlur={() => handleBlur("town")}
                  placeholder="e.g. Westlands, Kilimani, Juja, Thika"
                  required
                  aria-invalid={Boolean(touched.town && errors.town)}
                  className={`w-full rounded-xl border bg-surface-container-lowest px-3 py-2 text-sm text-on-surface outline-none transition-colors ${fieldBorder("town")}`}
                />
                {touched.town && errors.town ? (
                  <p className="mt-1 text-xs text-red-600 flex items-center gap-1 font-medium">
                    <AlertCircle size={13} />
                    {errors.town}
                  </p>
                ) : (
                  <p className="mt-1 text-[11px] text-on-surface-variant">
                    Required · Specify your estate, town, or area
                  </p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="checkout-address"
                  className="block text-xs font-medium text-on-surface mb-1"
                >
                  Street / Building / House Address <span className="text-red-600">*</span>
                </label>
                <input
                  id="checkout-address"
                  type="text"
                  name="address"
                  value={formData.address}
                  onChange={handleChange}
                  onBlur={() => handleBlur("address")}
                  placeholder="e.g. Kimathi Way, Eagle Plaza, 2nd Floor, Apt 4B"
                  required
                  aria-invalid={Boolean(touched.address && errors.address)}
                  className={`w-full rounded-xl border bg-surface-container-lowest px-3 py-2 text-sm text-on-surface outline-none transition-colors ${fieldBorder("address")}`}
                />
                {touched.address && errors.address ? (
                  <p className="mt-1 text-xs text-red-600 flex items-center gap-1 font-medium">
                    <AlertCircle size={13} />
                    {errors.address}
                  </p>
                ) : (
                  <p className="mt-1 text-[11px] text-on-surface-variant">
                    Required · Include building name, floor, or nearby landmark
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 3. Return Policy Notice */}
      <div className="rounded-2xl border border-surface-container-high/80 bg-surface-container-low/60 p-4 text-xs text-on-surface-variant space-y-1.5">
        <div className="flex items-center gap-1.5 font-bold text-on-surface text-sm">
          <ShieldCheck size={16} className="text-primary" />
          <span>Buyer Protection &amp; Return Policy</span>
        </div>
        <p className="text-[11px] leading-relaxed text-on-surface-variant">
          Fresh mushrooms and live spawn can be reported within 24–48 hours of collection or delivery if damaged. Approved refunds are credited directly to your M-Pesa number. By continuing, you agree to SmartMushroom’s{" "}
          <Link
            href="/terms"
            target="_blank"
            className="text-primary font-semibold underline hover:text-primary-container"
          >
            Terms of Service &amp; Return Policy
          </Link>
          .
        </p>
      </div>

      {/* 4. Submit Button */}
      <button
        type="submit"
        className="w-full rounded-xl bg-primary hover:bg-primary-container text-on-primary py-3 text-sm font-bold shadow-md transition-colors flex items-center justify-center gap-2"
      >
        Continue to Payment
      </button>
    </form>
  );
}
