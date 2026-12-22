"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "@/components/shop/cart/CartProvider";
import Breadcrumbs from "@/components/ui/breadcrumbs/Breadcrumbs";
import PaymentMethod from "@/components/shop/payment/PaymentMethod";
import OrderSummaryCheckout from "@/components/shop/checkout/OrderSummaryCheckout";
import MpesaModal, {
  type MpesaModalStage,
} from "@/components/shop/cart/MpesaModal";
import CardModal from "@/components/shop/cart/CardModal";
import { loadShipping, clearShipping } from "@/lib/checkout";
import {
  checkPaymentStatus,
  createOrder,
  createPayment,
} from "@/lib/orders";

const INITIAL_POLL_DELAY_MS = 6000;
const POLL_INTERVAL_MS = 4000;
const MAX_POLL_ATTEMPTS = 25; // ~100 seconds

export default function PaymentPageClient() {
  const router = useRouter();
  const { total, count, lines, clearCart } = useCart();

  const [paymentModal, setPaymentModal] = useState<"mpesa" | "card" | null>(
    null,
  );
  const [selectedMethod, setSelectedMethod] = useState<"mpesa" | "card" | null>(
    null,
  );
  const [mpesaStage, setMpesaStage] = useState<MpesaModalStage>("confirm");
  const [mpesaStatusText, setMpesaStatusText] = useState("");
  const [mpesaError, setMpesaError] = useState("");
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [activeOrderRef, setActiveOrderRef] = useState<string | undefined>(
    undefined,
  );

  const [submitting, setSubmitting] = useState(false);
  const [redirectingToReceipt, setRedirectingToReceipt] = useState(false);
  const [error, setError] = useState("");
  const [shippingPhone, setShippingPhone] = useState("");

  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pollAttemptsRef = useRef(0);
  const cancelledPollRef = useRef(false);
  const pollOnceRef = useRef<
    ((orderId: string, continueLoop: boolean) => Promise<void>) | null
  >(null);

  const stopPolling = useCallback(() => {
    cancelledPollRef.current = true;
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      const s = loadShipping();
      if (active && s?.phone) {
        setShippingPhone(s.phone);
      }
    });
    return () => {
      active = false;
      stopPolling();
    };
  }, [stopPolling]);

  // Only redirect to /cart if cart is truly empty AND we aren't actively paying or navigating to the receipt
  useEffect(() => {
    if (count === 0 && !submitting && !redirectingToReceipt && !paymentModal) {
      router.push("/cart");
    }
  }, [count, submitting, redirectingToReceipt, paymentModal, router]);

  const finishSuccessfulPayment = useCallback(
    (orderId: string) => {
      stopPolling();
      setMpesaStage("confirmed");
      setRedirectingToReceipt(true);
      clearShipping();
      clearCart();
      // Navigate straight to the downloadable receipt page
      router.replace(`/orders/${orderId}/receipt`);
    },
    [clearCart, router, stopPolling],
  );

  const pollOnce = useCallback(
    async (orderId: string, continueLoop: boolean) => {
      try {
        const latest = await checkPaymentStatus(orderId);
        if (cancelledPollRef.current) return;

        if (latest.status === "completed") {
          finishSuccessfulPayment(orderId);
          return;
        }

        if (latest.status === "failed") {
          stopPolling();
          setSubmitting(false);
          setMpesaStage("failed");
          setMpesaError(
            latest.resultDesc ||
              "M-Pesa payment was cancelled or failed. Please try again.",
          );
          return;
        }

        if (latest.resultDesc) {
          setMpesaStatusText(latest.resultDesc);
        }

        if (continueLoop) {
          pollAttemptsRef.current += 1;
          if (pollAttemptsRef.current >= MAX_POLL_ATTEMPTS) {
            stopPolling();
            setSubmitting(false);
            setMpesaStage("failed");
            setMpesaError(
              "We haven't received confirmation from Safaricom yet. If you already paid, check your WhatsApp/email or click Retry.",
            );
            return;
          }
          pollTimerRef.current = setTimeout(() => {
            void pollOnceRef.current?.(orderId, true);
          }, POLL_INTERVAL_MS);
        }
      } catch {
        if (continueLoop && !cancelledPollRef.current) {
          pollAttemptsRef.current += 1;
          if (pollAttemptsRef.current < MAX_POLL_ATTEMPTS) {
            pollTimerRef.current = setTimeout(() => {
              void pollOnceRef.current?.(orderId, true);
            }, POLL_INTERVAL_MS);
          }
        }
      }
    },
    [finishSuccessfulPayment, stopPolling],
  );

  useEffect(() => {
    pollOnceRef.current = pollOnce;
  }, [pollOnce]);

  if (count === 0 && !submitting && !redirectingToReceipt && !paymentModal) {
    return null;
  }

  const handlePaymentSelect = (method: "mpesa" | "card") => {
    setSelectedMethod(method);
    setError("");
  };

  const handlePayNow = () => {
    if (!selectedMethod) {
      setError("Please select a payment method");
      return;
    }
    if (selectedMethod === "card") {
      setError(
        "Card payments are coming soon. Please select M-Pesa to proceed with your order.",
      );
      return;
    }
    setError("");
    setMpesaError("");
    setMpesaStatusText("");
    setMpesaStage("confirm");
    setPaymentModal("mpesa");
  };

  /**
   * Creates the order, initiates the M-Pesa STK push, and polls until confirmed.
   * The cart is NEVER cleared unless M-Pesa confirms payment success.
   */
  const handleSendMpesaStk = async (mpesaPhone: string): Promise<void> => {
    const shipping = loadShipping();
    if (!shipping) {
      setError("Your shipping details are missing — please restart checkout.");
      setPaymentModal(null);
      return;
    }

    stopPolling();
    setSubmitting(true);
    setError("");
    setMpesaError("");
    setMpesaStage("sending");
    setMpesaStatusText("Creating your order and sending M-Pesa STK Push…");

    try {
      // Reuse existing pending order on retry/resend to avoid creating duplicate orders
      let orderId = activeOrderId;
      let orderTotal = total;

      if (!orderId) {
        const order = await createOrder({
          items: lines.map((line) => ({
            productId: line.id,
            quantity: line.qty,
          })),
          shipping: { ...shipping, phone: mpesaPhone || shipping.phone },
        });
        orderId = order.id;
        orderTotal = order.total;
        setActiveOrderId(order.id);
        setActiveOrderRef(order.reference);
      }

      const payment = await createPayment({
        orderId,
        method: "mpesa",
        amount: orderTotal,
        phone: mpesaPhone || shipping.phone,
      });

      if (payment.status === "completed") {
        finishSuccessfulPayment(orderId);
        return;
      }

      // Real STK Push sent — wait for customer PIN confirmation without clearing cart!
      setMpesaStage("awaiting_pin");
      setMpesaStatusText(
        payment.customerMessage ||
          "STK Push sent! Please enter your M-Pesa PIN on your phone.",
      );

      cancelledPollRef.current = false;
      pollAttemptsRef.current = 0;
      const targetOrderId = orderId;
      pollTimerRef.current = setTimeout(() => {
        void pollOnce(targetOrderId, true);
      }, INITIAL_POLL_DELAY_MS);
    } catch (err) {
      stopPolling();
      setSubmitting(false);
      setMpesaStage("failed");
      setMpesaError(
        err instanceof Error
          ? err.message
          : "Could not send M-Pesa STK Push. Please check your phone number and try again.",
      );
    }
  };

  const handleCloseModal = () => {
    stopPolling();
    setSubmitting(false);
    setPaymentModal(null);
    setMpesaStage("confirm");
    setActiveOrderId(null);
    setActiveOrderRef(undefined);
  };

  const breadcrumbItems = [
    { label: "Cart", href: "/cart" },
    { label: "Checkout", href: "/checkout" },
    { label: "Payment" },
  ];

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-12">
      <Breadcrumbs items={breadcrumbItems} />

      <div className="mb-8">
        <h1 className="font-headline-xl text-2xl font-extrabold text-on-surface sm:text-3xl">
          Payment
        </h1>
        <p className="mt-1 text-sm text-on-surface-variant">
          Choose your preferred payment method
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-error/30 bg-error-container/60 p-3 text-sm text-on-error-container"
        >
          {error}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="order-2 space-y-6 lg:order-1 lg:col-span-7">
          <PaymentMethod
            total={total}
            phone={shippingPhone}
            onPaymentSelect={handlePaymentSelect}
            onPayNow={handlePayNow}
            paying={submitting}
          />
        </div>
        <div className="order-1 lg:order-2 lg:col-span-5">
          <div className="sticky top-24">
            <OrderSummaryCheckout showHandling={false} />
          </div>
        </div>
      </div>

      {paymentModal === "mpesa" && (
        <MpesaModal
          phone={shippingPhone}
          total={total}
          stage={mpesaStage}
          statusMessage={mpesaStatusText}
          errorMessage={mpesaError}
          orderReference={activeOrderRef}
          onSendStk={handleSendMpesaStk}
          onCheckNow={
            activeOrderId ? () => pollOnce(activeOrderId, false) : undefined
          }
          onClose={handleCloseModal}
        />
      )}
      {paymentModal === "card" && (
        <CardModal
          total={total}
          paying={submitting}
          onConfirm={() => {
            setError("Card payments are coming soon. Please use M-Pesa.");
            setPaymentModal(null);
          }}
          onClose={() => setPaymentModal(null)}
        />
      )}
    </div>
  );
}
