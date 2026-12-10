"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Download, ExternalLink, MapPin, MessageCircle } from "lucide-react";
import { formatKsh } from "@/lib/format";
import { CONTACT_INFO } from "@/lib/site";
import {
  buildOrderReceiptWhatsAppMessage,
  buildOrderReceiptWhatsAppUrl,
} from "@/lib/whatsapp";
import type { AdminOrder } from "@/lib/admin/types";

const JHUB_MAPS_EMBED_URL =
  "https://maps.google.com/maps?q=JHUB+Africa,+JKUAT,+Juja,+Kenya&z=16&output=embed";

function formatEatTimestamp(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-KE", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Africa/Nairobi",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

/**
 * Subtle concentric circles stationery pattern over warm ivory paper.
 */
const CIRCLES_PATTERN_URL = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'>
    <g fill='none' stroke='%23052d16' stroke-opacity='0.045' stroke-width='1'>
      <circle cx='32' cy='32' r='16'/>
    </g>
    <circle cx='32' cy='32' r='4' fill='%23052d16' fill-opacity='0.04'/>
  </svg>`,
)}")`;

export default function ReceiptView({ order }: { order: AdminOrder }) {
  const transactionCode =
    order.mpesaReceiptNumber ||
    order.paymentReference ||
    order.checkoutRequestId ||
    "Pending";
  const paymentTimestamp = formatEatTimestamp(
    order.paidAt || order.updatedAt || order.createdAt,
  );
  const downloadHref = `/api/orders/${order.id}/receipt?download=1`;
  const isPaid = order.status === "paid";
  const [origin, setOrigin] = useState("https://smartmushroom.co.ke");

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.origin) {
      queueMicrotask(() => setOrigin(window.location.origin));
    }
  }, []);

  const publicReceiptUrl = `${origin}/orders/${order.id}/receipt`;
  const whatsappHref = buildOrderReceiptWhatsAppUrl(
    order.phone,
    buildOrderReceiptWhatsAppMessage(order, publicReceiptUrl),
  );

  const fulfilmentLabel =
    order.pickupOption === "jkuat"
      ? "JHUB Africa, JKUAT Main Campus, Juja (Pickup)"
      : [order.address, order.town, order.county].filter(Boolean).join(", ");

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-8 sm:px-6 lg:py-12">
      {/* Top Utility Actions (hidden when printing) */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href="/shop"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-on-surface-variant transition-colors hover:text-primary"
        >
          <ArrowLeft size={16} />
          Back to shop
        </Link>

        <div className="flex flex-wrap items-center gap-2.5">
          {whatsappHref ? (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-primary/25 bg-primary/8 px-4 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-on-primary"
            >
              <MessageCircle size={14} />
              Send on WhatsApp
            </a>
          ) : null}

          <a
            href={downloadHref}
            download
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 text-xs font-semibold text-on-primary transition-colors hover:bg-primary-container"
          >
            <Download size={14} />
            Download PDF receipt
          </a>
        </div>
      </div>

      {/* Artisanal Stationery Receipt Sheet with subtle circles pattern */}
      <article
        style={{ backgroundImage: CIRCLES_PATTERN_URL }}
        className="relative overflow-hidden rounded-2xl border border-outline-variant/70 bg-[#fffdfb] shadow-[0_12px_40px_rgba(5,45,22,0.08)] print:rounded-none print:border-0 print:shadow-none"
      >
        <div className="p-7 sm:p-11">
          {/* Letterhead */}
          <div className="flex flex-col justify-between gap-6 border-b-2 border-primary/15 pb-7 sm:flex-row sm:items-start">
            <div className="flex items-start gap-3.5">
              <Image
                src="/smartmushroom_logo.png"
                alt="SmartMushroom"
                width={44}
                height={44}
                className="h-11 w-auto shrink-0 object-contain"
              />
              <div>
                <h1 className="font-headline text-xl font-bold tracking-tight text-primary">
                  SmartMushroom Ltd.
                </h1>
                <p className="mt-1 text-xs leading-relaxed text-on-surface-variant">
                  <a
                    href={CONTACT_INFO.locationMapHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-primary hover:underline"
                  >
                    {CONTACT_INFO.locationShort}
                  </a>
                  <br />
                  {CONTACT_INFO.phoneDisplay} · {CONTACT_INFO.email}
                </p>
              </div>
            </div>

            <div className="flex items-start justify-between gap-4 sm:flex-col sm:items-end">
              <div className="sm:text-right">
                <p className="font-headline text-label-sm font-bold uppercase tracking-widest text-outline">
                  Payment Receipt
                </p>
                <p className="mt-0.5 font-mono text-base font-bold text-on-surface">
                  {order.reference}
                </p>
              </div>

              {/* Authentic Stamp Seal */}
              <span
                className={`inline-block -rotate-2 rounded-md border-2 px-3 py-0.5 font-headline text-label-sm font-extrabold uppercase tracking-widest ${
                  isPaid
                    ? "border-primary/80 text-primary"
                    : "border-secondary/80 text-secondary"
                }`}
              >
                {isPaid ? "Paid" : order.status}
              </span>
            </div>
          </div>

          {/* Customer & Transaction Metadata */}
          <div className="grid gap-8 border-b border-dashed border-outline-variant/80 py-7 sm:grid-cols-2">
            <div className="space-y-1.5">
              <p className="text-label-sm font-bold uppercase tracking-wider text-outline">
                Received From
              </p>
              <p className="font-headline text-base font-semibold text-on-surface">
                {order.customerName}
              </p>
              <p className="text-xs text-on-surface-variant">
                {order.phone}
                {order.email ? ` · ${order.email}` : ""}
              </p>
              <p className="pt-1 text-xs leading-relaxed text-on-surface-variant">
                <span className="font-semibold text-on-surface">
                  {order.pickupOption === "jkuat" ? "Pickup: " : "Delivery: "}
                </span>
                {fulfilmentLabel}
              </p>
            </div>

            <dl className="space-y-2.5 text-xs sm:text-right">
              <div className="flex justify-between gap-4 sm:justify-end">
                <dt className="text-outline">M-Pesa Code</dt>
                <dd className="font-mono text-sm font-bold text-primary">
                  {transactionCode}
                </dd>
              </div>
              <div className="flex justify-between gap-4 sm:justify-end">
                <dt className="text-outline">Date &amp; Time</dt>
                <dd className="font-medium text-on-surface">
                  {paymentTimestamp}
                </dd>
              </div>
              <div className="flex justify-between gap-4 sm:justify-end">
                <dt className="text-outline">Method</dt>
                <dd className="font-medium text-on-surface">M-Pesa</dd>
              </div>
            </dl>
          </div>

          {/* JHUB Location Mini-Map & Direct Google Maps Link */}
          <div className="border-b border-dashed border-outline-variant/80 py-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-start gap-2">
                <MapPin
                  size={15}
                  className="mt-0.5 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-label-sm font-bold uppercase tracking-wider text-outline">
                    {order.pickupOption === "jkuat"
                      ? "Pickup Location"
                      : "SmartMushroom Hub Location"}
                  </p>
                  <p className="mt-0.5 text-xs font-medium text-on-surface">
                    {CONTACT_INFO.locationLabel}
                  </p>
                </div>
              </div>

              <a
                href={CONTACT_INFO.locationMapHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-primary/25 bg-primary/5 px-3 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-on-primary"
              >
                <span>Open JHUB in Google Maps</span>
                <ExternalLink size={12} aria-hidden="true" />
              </a>
            </div>

            <div className="mt-3 overflow-hidden rounded-xl border border-outline-variant/60 bg-surface-container-low print:hidden">
              <iframe
                title="JHUB Africa, JKUAT location on Google Maps"
                src={JHUB_MAPS_EMBED_URL}
                className="h-40 w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>

          {/* Itemized Ledger */}
          <div className="py-7">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-on-surface/15 text-label-sm font-bold uppercase tracking-wider text-outline">
                  <th className="pb-3 pr-4">Item</th>
                  <th className="px-3 pb-3 text-center">Qty</th>
                  <th className="px-3 pb-3 text-right">Rate</th>
                  <th className="pb-3 pl-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/35">
                {order.items.map((item) => (
                  <tr key={item.productId}>
                    <td className="py-3.5 pr-4 font-medium text-on-surface">
                      {item.name}
                    </td>
                    <td className="px-3 py-3.5 text-center tabular-nums text-on-surface-variant">
                      {item.quantity}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-right tabular-nums text-on-surface-variant">
                      {formatKsh(item.unitPrice)}
                    </td>
                    <td className="whitespace-nowrap py-3.5 pl-4 text-right font-semibold tabular-nums text-on-surface">
                      {formatKsh(item.lineTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Totals Block */}
            <div className="mt-6 flex justify-end border-t border-dashed border-outline-variant/80 pt-5">
              <div className="w-full max-w-xs space-y-2 text-sm">
                <div className="flex items-center justify-between text-on-surface-variant">
                  <span>Subtotal</span>
                  <span className="tabular-nums font-medium text-on-surface">
                    {formatKsh(order.subtotal)}
                  </span>
                </div>
                <div className="flex items-baseline justify-between border-t-2 border-primary pt-3">
                  <span className="font-headline text-sm font-bold uppercase tracking-wider text-primary">
                    Total Paid
                  </span>
                  <span className="font-headline text-2xl font-bold tabular-nums text-primary">
                    {formatKsh(order.total)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Quiet Human Footer Note & Partner Lockup */}
          <div className="flex flex-col items-start justify-between gap-4 border-t border-outline-variant/45 pt-6 text-xs text-outline sm:flex-row sm:items-center">
            <p className="leading-relaxed">
              WhatsApp receipt confirmation for{" "}
              <span className="font-medium text-on-surface">{order.phone}</span>
              {order.email ? (
                <>
                  {" "}
                  and email{" "}
                  <span className="font-medium text-on-surface">
                    {order.email}
                  </span>
                </>
              ) : null}
              .
            </p>
            <div className="flex shrink-0 items-center gap-3 opacity-85">
              <Image
                src="/partners/jkuat.png"
                alt="JKUAT"
                width={100}
                height={50}
                className="h-6 w-auto object-contain"
              />
              <Image
                src="/partners/jhub.png"
                alt="JHUB Africa"
                width={100}
                height={50}
                className="h-6 w-auto object-contain"
              />
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}
