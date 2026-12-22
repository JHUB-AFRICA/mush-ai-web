"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, RefreshCw, Smartphone, X } from "lucide-react";
import { formatKsh } from "@/lib/format";
import { mpesaPhoneSchema } from "@/lib/schemas";

export type MpesaModalStage =
  | "confirm"
  | "sending"
  | "awaiting_pin"
  | "confirmed"
  | "failed";

interface MpesaModalProps {
  phone: string;
  total: number;
  stage: MpesaModalStage;
  statusMessage?: string;
  errorMessage?: string;
  orderReference?: string;
  onClose: () => void;
  /** Sends the STK Push to the entered M-Pesa phone number. */
  onSendStk: (mpesaPhone: string) => void | Promise<void>;
  /** Manually re-checks payment status while waiting on the PIN prompt. */
  onCheckNow?: () => void | Promise<void>;
}

export default function MpesaModal({
  phone,
  total,
  stage,
  statusMessage,
  errorMessage,
  orderReference,
  onClose,
  onSendStk,
  onCheckNow,
}: MpesaModalProps) {
  const [mpesaPhone, setMpesaPhone] = useState(phone);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(15);

  function triggerSendStk() {
    const parsed = mpesaPhoneSchema.safeParse({ phone: mpesaPhone });
    if (!parsed.success) {
      setPhoneError(
        parsed.error.issues[0]?.message ?? "Enter a valid M-Pesa phone number.",
      );
      return;
    }
    setPhoneError(null);
    void onSendStk(parsed.data.phone);
  }
  const canDismiss = stage !== "sending" && stage !== "confirmed";

  useEffect(() => {
    if (stage !== "awaiting_pin") return;
    let active = true;
    queueMicrotask(() => {
      if (active) setResendCooldown(15);
    });
    const interval = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [stage]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm"
        onClick={canDismiss ? onClose : undefined}
      />

      {/* Modal */}
      <div className="relative z-10 w-full max-w-md rounded-3xl border border-surface-container-high bg-surface-container-lowest p-6 shadow-2xl">
        {canDismiss ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close M-Pesa dialog"
            className="absolute right-4 top-4 cursor-pointer rounded-full p-1.5 text-on-surface-variant transition-colors hover:bg-surface-container"
          >
            <X size={18} />
          </button>
        ) : null}

        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-xl font-black text-primary">
          {stage === "confirmed" ? (
            <CheckCircle2 size={26} />
          ) : stage === "awaiting_pin" || stage === "sending" ? (
            <Smartphone size={24} />
          ) : (
            "M"
          )}
        </div>

        <h3 className="font-headline-sm text-lg font-bold text-on-surface">
          {stage === "awaiting_pin"
            ? "Check Your Phone for M-Pesa Prompt"
            : stage === "confirmed"
              ? "Payment Confirmed"
              : stage === "failed"
                ? "M-Pesa Payment Not Completed"
                : "Lipa Na M-Pesa Online"}
        </h3>

        <p className="mt-1 text-xs leading-relaxed text-on-surface-variant">
          {stage === "awaiting_pin"
            ? "Enter your M-Pesa PIN on your phone to complete payment. Keep this window open while we confirm your transaction."
            : stage === "confirmed"
              ? "Your payment has been received. Taking you to your downloadable receipt…"
              : stage === "failed"
                ? "Your cart items are still saved. You can retry the M-Pesa prompt below."
                : "Confirm the Safaricom M-Pesa number below to receive the STK Push prompt directly on your phone."}
        </p>

        {/* Summary Box */}
        <div className="my-4 space-y-2 rounded-2xl border border-primary/25 bg-primary/5 p-4 text-xs">
          <div className="flex justify-between">
            <span className="text-on-surface-variant">Merchant:</span>
            <span className="font-bold text-on-surface">SmartMushroom Kenya</span>
          </div>
          {orderReference ? (
            <div className="flex justify-between">
              <span className="text-on-surface-variant">Order Number:</span>
              <span className="font-mono font-bold text-primary">{orderReference}</span>
            </div>
          ) : null}
          <div className="flex justify-between">
            <span className="text-on-surface-variant">M-Pesa Number:</span>
            <span className="font-bold text-on-surface">{mpesaPhone || "—"}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-on-surface-variant">Amount to Pay:</span>
            <span className="text-sm font-extrabold text-primary">
              {formatKsh(total)}
            </span>
          </div>
        </div>

        {/* Editable Phone Number in Confirm / Failed stage */}
        {(stage === "confirm" || stage === "failed") ? (
          <div className="mb-4">
            <label
              htmlFor="mpesa-stk-phone"
              className="mb-1.5 block text-xs font-semibold text-on-surface"
            >
              Safaricom M-Pesa Phone Number
            </label>
            <input
              id="mpesa-stk-phone"
              type="tel"
              value={mpesaPhone}
              onChange={(e) => {
                setMpesaPhone(e.target.value);
                if (phoneError) setPhoneError(null);
              }}
              placeholder="e.g. 0712345678"
              className="h-10 w-full rounded-xl border border-outline-variant bg-white px-3.5 text-sm text-on-surface outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
            {phoneError ? (
              <p role="alert" className="mt-1.5 text-xs font-medium text-error">
                {phoneError}
              </p>
            ) : null}
          </div>
        ) : null}

        {/* Waiting Status Banner */}
        {stage === "sending" || stage === "awaiting_pin" ? (
          <div className="mb-5 flex items-center gap-3 rounded-xl border border-primary/25 bg-surface-container-low px-4 py-3 text-xs text-on-surface">
            <Loader2 size={18} className="shrink-0 animate-spin text-primary" />
            <span>
              {statusMessage ||
                (stage === "sending"
                  ? "Sending M-Pesa STK Push to your phone…"
                  : "Waiting for M-Pesa PIN confirmation…")}
            </span>
          </div>
        ) : null}

        {/* Error Banner */}
        {stage === "failed" && errorMessage ? (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-xl border border-error/30 bg-error-container/50 p-3.5 text-xs text-on-error-container"
          >
            <AlertCircle size={16} className="mt-0.5 shrink-0 text-error" />
            <span>{errorMessage}</span>
          </div>
        ) : null}

        {/* Confirmed Banner */}
        {stage === "confirmed" ? (
          <div className="mb-2 flex items-center justify-center gap-2 rounded-xl bg-primary-fixed px-4 py-3 text-xs font-semibold text-on-primary-fixed">
            <Loader2 size={15} className="animate-spin text-primary" />
            <span>Opening your receipt…</span>
          </div>
        ) : null}

        {/* Action Buttons */}
        {stage === "confirm" || stage === "failed" ? (
          <button
            type="button"
            disabled={!mpesaPhone.trim()}
            onClick={triggerSendStk}
            className="w-full cursor-pointer rounded-xl bg-primary py-3 text-xs font-bold text-on-primary shadow-md transition-colors hover:bg-primary-container disabled:cursor-not-allowed disabled:opacity-60"
          >
            {stage === "failed" ? "Retry M-Pesa STK Push" : "Send M-Pesa STK Push"}
          </button>
        ) : null}

        {stage === "awaiting_pin" ? (
          <div className="space-y-2.5">
            <div className="flex items-center gap-2.5">
              {onCheckNow ? (
                <button
                  type="button"
                  onClick={() => void onCheckNow()}
                  className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-primary py-2.5 text-xs font-bold text-on-primary transition-colors hover:bg-primary-container"
                >
                  <RefreshCw size={14} />
                  I&apos;ve Entered My PIN
                </button>
              ) : null}
              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer rounded-xl border border-outline-variant px-4 py-2.5 text-xs font-semibold text-on-surface-variant transition-colors hover:bg-surface-container-low"
              >
                Cancel
              </button>
            </div>
            <div className="flex items-center justify-between pt-1 text-[11px] text-on-surface-variant">
              <span>Didn&apos;t receive the prompt? Keep your phone unlocked.</span>
              <button
                type="button"
                disabled={resendCooldown > 0 || !mpesaPhone.trim()}
                onClick={() => void onSendStk(mpesaPhone.trim())}
                className="shrink-0 font-semibold text-primary underline underline-offset-2 transition-colors hover:text-primary-container disabled:cursor-not-allowed disabled:text-on-surface-variant/50 disabled:no-underline"
              >
                {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend STK"}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
