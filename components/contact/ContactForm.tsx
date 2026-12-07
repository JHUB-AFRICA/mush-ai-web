"use client";

import { FormEvent, useState } from "react";
import { contactFormSchema, extractFieldErrors } from "@/lib/schemas";

const TOPICS = [
  "Product inquiries",
  "Grow kits & spawn",
  "Training",
  "Workshops",
  "IoT & smart farm monitoring",
  "Pumice farm structures",
  "Orders & delivery",
  "Partnerships",
  "Other",
];

type ContactField = "name" | "email" | "subject" | "message";

const baseInputClass =
  "w-full rounded-xl border bg-white/10 px-4 py-3 text-sm text-white outline-none backdrop-blur-xs transition placeholder:text-white/55 focus:bg-white/15 focus:ring-2";

export default function ContactForm() {
  const [values, setValues] = useState({
    name: "",
    email: "",
    subject: "",
    message: "",
  });
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<ContactField, string>>
  >({});
  const [touched, setTouched] = useState<
    Partial<Record<ContactField, boolean>>
  >({});
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  function validateField(field: ContactField, nextValues: typeof values) {
    const parsed = contactFormSchema.safeParse(nextValues);
    if (parsed.success) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
      return;
    }
    const errs = extractFieldErrors<ContactField>(parsed.error);
    setFieldErrors((prev) => ({ ...prev, [field]: errs[field] }));
  }

  function handleChange(field: ContactField, value: string) {
    const nextValues = { ...values, [field]: value };
    setValues(nextValues);
    setSent(false);
    setError("");
    if (touched[field]) {
      validateField(field, nextValues);
    }
  }

  function handleBlur(field: ContactField) {
    setTouched((prev) => ({ ...prev, [field]: true }));
    validateField(field, values);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSent(false);

    setTouched({ name: true, email: true, subject: true, message: true });

    const parsed = contactFormSchema.safeParse(values);
    if (!parsed.success) {
      setFieldErrors(extractFieldErrors<ContactField>(parsed.error));
      setError("Please check the highlighted fields before sending.");
      return;
    }

    setFieldErrors({});
    setSending(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? "Something went wrong");
      }

      setSent(true);
      setValues({ name: "", email: "", subject: "", message: "" });
      setTouched({});
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSending(false);
    }
  }

  const inputClass = (field: ContactField) =>
    `${baseInputClass} ${
      touched[field] && fieldErrors[field]
        ? "border-error-container focus:border-error-container focus:ring-error-container/30"
        : "border-white/20 focus:border-secondary-fixed focus:ring-secondary-fixed/25"
    }`;

  return (
    <div className="rounded-2xl border border-white/20 bg-white/10 p-6 text-white shadow-2xl backdrop-blur-md md:p-8">
      <h2 className="text-2xl font-bold text-white">Send Us a Message</h2>

      <p className="mt-2 text-sm leading-6 text-white/80">
        Fill in the form below and tell us how we can help. All fields marked{" "}
        <span className="font-bold text-secondary-fixed">*</span> are required.
      </p>

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
        <div>
          <label htmlFor="name" className="mb-2 block text-sm font-medium text-white/90">
            Full Name <span className="text-secondary-fixed">*</span>
          </label>
          <input
            id="name"
            name="name"
            type="text"
            value={values.name}
            onChange={(e) => handleChange("name", e.target.value)}
            onBlur={() => handleBlur("name")}
            placeholder="Enter your full name"
            required
            aria-invalid={Boolean(touched.name && fieldErrors.name)}
            className={inputClass("name")}
          />
          {touched.name && fieldErrors.name && (
            <p className="mt-1.5 text-xs font-medium text-error-container">
              {fieldErrors.name}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="email" className="mb-2 block text-sm font-medium text-white/90">
            Email Address <span className="text-secondary-fixed">*</span>
          </label>
          <input
            id="email"
            name="email"
            type="email"
            value={values.email}
            onChange={(e) => handleChange("email", e.target.value)}
            onBlur={() => handleBlur("email")}
            placeholder="you@example.com"
            required
            aria-invalid={Boolean(touched.email && fieldErrors.email)}
            className={inputClass("email")}
          />
          {touched.email && fieldErrors.email && (
            <p className="mt-1.5 text-xs font-medium text-error-container">
              {fieldErrors.email}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="subject"
            className="mb-2 block text-sm font-medium text-white/90"
          >
            Subject <span className="text-secondary-fixed">*</span>
          </label>
          <div className="relative">
            <select
              id="subject"
              name="subject"
              required
              value={values.subject}
              onChange={(e) => handleChange("subject", e.target.value)}
              onBlur={() => handleBlur("subject")}
              aria-invalid={Boolean(touched.subject && fieldErrors.subject)}
              className={`${inputClass("subject")} appearance-none pr-10 ${
                !values.subject ? "text-white/55" : ""
              }`}
            >
              <option value="" disabled className="bg-primary text-white/70">
                Select a topic
              </option>
              {TOPICS.map((topic) => (
                <option key={topic} value={topic} className="bg-primary text-white">
                  {topic}
                </option>
              ))}
            </select>
            <svg
              aria-hidden
              viewBox="0 0 20 20"
              className="pointer-events-none absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-white/75"
              fill="currentColor"
            >
              <path d="M5.5 7.5 10 12l4.5-4.5-1.4-1.4L10 9.2 6.9 6.1z" />
            </svg>
          </div>
          {touched.subject && fieldErrors.subject && (
            <p className="mt-1.5 text-xs font-medium text-error-container">
              {fieldErrors.subject}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="message"
            className="mb-2 block text-sm font-medium text-white/90"
          >
            Message <span className="text-secondary-fixed">*</span>
          </label>
          <textarea
            id="message"
            name="message"
            rows={4}
            value={values.message}
            onChange={(e) => handleChange("message", e.target.value)}
            onBlur={() => handleBlur("message")}
            placeholder="Write your message here..."
            required
            aria-invalid={Boolean(touched.message && fieldErrors.message)}
            className={`${inputClass("message")} resize-y`}
          />
          {touched.message && fieldErrors.message && (
            <p className="mt-1.5 text-xs font-medium text-error-container">
              {fieldErrors.message}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={sending}
          className="w-full rounded-xl bg-secondary-container px-6 py-3.5 font-label-lg text-label-lg font-bold text-on-secondary shadow-lg transition-all duration-200 hover:bg-secondary disabled:opacity-60"
        >
          {sending ? "Sending…" : "Send Message"}
        </button>

        {sent && (
          <p className="text-sm font-semibold text-primary-fixed">
            Thanks — your message has been sent. We&apos;ll get back to you
            within one business day.
          </p>
        )}

        {error && (
          <p role="alert" className="text-sm font-semibold text-error-container">
            {error}
          </p>
        )}
      </form>
    </div>
  );
}

