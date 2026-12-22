"use client";

import { useState } from "react";
import { CreditCard } from "lucide-react";
import { formatKsh } from "@/lib/format";

interface PaymentMethodProps {
  total: number;
  phone?: string;
  onPaymentSelect: (method: "mpesa" | "card") => void;
  /** Called when the user confirms they want to pay with the selected method. */
  onPayNow?: () => void;
  /** True while an order/payment request is in flight. */
  paying?: boolean;
}

export default function PaymentMethod({
  total,
  phone = "",
  onPaymentSelect,
  onPayNow,
  paying = false,
}: PaymentMethodProps) {
  const [selectedMethod, setSelectedMethod] = useState<"mpesa" | "card" | null>(null);

  const handleSelect = (method: "mpesa" | "card") => {
    setSelectedMethod(method);
    onPaymentSelect(method);
  };

  return (
    <div className="rounded-2xl border border-surface-container-high/80 bg-surface-container-lowest p-5 shadow-sm">
      <h2 className="font-headline-sm text-base font-bold text-on-surface mb-4">
        Payment Method
      </h2>
      
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => handleSelect("mpesa")}
          className={`w-full flex items-center gap-4 p-4 rounded-xl border-2 transition-all text-left ${
            selectedMethod === "mpesa"
              ? "border-primary bg-primary/5"
              : "border-surface-container-high hover:border-primary/50"
          }`}
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-on-primary font-black text-lg">
            M
          </div>
          <div className="flex-1">
            <p className="font-semibold text-on-surface">M-Pesa</p>
            <p className="text-xs text-on-surface-variant">Pay via M-Pesa STK Push</p>
          </div>
          <div className="w-5 h-5 rounded-full border-2 border-surface-container-high flex items-center justify-center">
            {selectedMethod === "mpesa" && (
              <div className="w-3 h-3 rounded-full bg-primary" />
            )}
          </div>
        </button>

        {selectedMethod === "mpesa" && (
          <div className="ml-4 p-4 rounded-xl border border-primary/25 bg-primary/5 space-y-3">
            <div className="text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Phone Number:</span>
                <span className="font-semibold text-on-surface">{phone || "Not provided"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Amount:</span>
                <span className="font-bold text-primary">{formatKsh(total)}</span>
              </div>
            </div>
            <button
              type="button"
              className="w-full rounded-lg bg-primary hover:bg-primary-container text-on-primary py-2.5 text-sm font-semibold transition-colors disabled:opacity-60"
              disabled={paying}
              onClick={onPayNow}
            >
              {paying ? "Processing…" : "Send STK Push"}
            </button>
            <p className="text-[10px] text-on-surface-variant text-center">
              You will receive a prompt on your phone to enter your M-Pesa PIN
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={() => handleSelect("card")}
          className={`w-full flex items-center gap-4 p-4 rounded-xl border-2 transition-all text-left ${
            selectedMethod === "card"
              ? "border-primary bg-primary/5"
              : "border-surface-container-high hover:border-primary/50"
          }`}
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <CreditCard size={22} />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <p className="font-semibold text-on-surface">Card Payment</p>
              <span className="rounded-full bg-surface-container-high px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
                Coming Soon
              </span>
            </div>
            <p className="text-xs text-on-surface-variant">Visa, Mastercard, Debit Cards</p>
          </div>
          <div className="w-5 h-5 rounded-full border-2 border-surface-container-high flex items-center justify-center">
            {selectedMethod === "card" && (
              <div className="w-3 h-3 rounded-full bg-primary" />
            )}
          </div>
        </button>

        {selectedMethod === "card" && (
          <div className="ml-4 p-5 rounded-xl border border-outline-variant/60 bg-surface-container-low/70 space-y-3">
            <div className="flex items-start gap-3">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary-fixed/70 text-secondary">
                <CreditCard size={18} />
              </div>
              <div className="space-y-1">
                <h4 className="text-xs font-bold text-on-surface">
                  Card Gateway Under Integration
                </h4>
                <p className="text-xs leading-relaxed text-on-surface-variant">
                  Direct debit and credit card processing (Visa, Mastercard) is currently being integrated and will be available shortly.
                </p>
                <p className="text-xs font-medium text-primary">
                  Please use <strong>M-Pesa STK Push</strong> for immediate order placement and instant payment confirmation.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="pt-4 mt-4 border-t border-surface-container-high/80">
        <div className="flex justify-between items-center">
          <span className="font-semibold text-on-surface">Amount to Pay</span>
          <span className="text-xl font-bold text-on-surface">{formatKsh(total)}</span>
        </div>
      </div>
    </div>
  );
}
