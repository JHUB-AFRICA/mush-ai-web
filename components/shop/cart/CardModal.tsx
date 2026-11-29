"use client";

import { CreditCard, Clock } from "lucide-react";
import { formatKsh } from "@/lib/format";

interface CardModalProps {
  total: number;
  onClose: () => void;
  onConfirm?: () => void | Promise<void>;
  paying?: boolean;
}

export default function CardModal({
  total,
  onClose,
}: CardModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative z-10 w-full max-w-md rounded-3xl border border-surface-container-high bg-surface-container-lowest p-6 shadow-2xl animate-in zoom-in-95 duration-200">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-1.5 text-on-surface-variant hover:bg-surface-container transition-colors"
        >
          <span className="sr-only">Close</span>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </svg>
        </button>

        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-600 mb-4">
          <Clock size={24} />
        </div>
        <h3 className="font-headline-sm text-lg font-bold text-on-surface">
          Card Payment Under Integration
        </h3>
        <p className="mt-1 text-xs text-on-surface-variant leading-relaxed">
          Direct debit and credit card processing (Visa, Mastercard) is currently in development for Kenyan bank cards and will be activated soon.
        </p>

        <div className="my-5 rounded-2xl border border-outline-variant/60 bg-surface-container-low/70 p-4 space-y-2.5 text-xs">
          <div className="flex justify-between items-center pb-2 border-b border-outline-variant/50">
            <span className="text-on-surface-variant">Order Total:</span>
            <span className="font-bold text-on-surface text-sm">
              {formatKsh(total)}
            </span>
          </div>
          <p className="text-on-surface-variant leading-relaxed">
            To place your order now, please close this dialog and proceed with <strong>M-Pesa STK Push</strong>. Your order will be confirmed immediately.
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full rounded-xl bg-primary hover:bg-primary-container text-on-primary py-3 text-xs font-bold shadow-md transition-colors"
        >
          Back to Payment Options
        </button>
      </div>
    </div>
  );
}
