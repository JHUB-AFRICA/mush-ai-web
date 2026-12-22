import { asString, fail, handleError, ok, readJson } from "@/lib/api";
import { requireAdmin } from "@/lib/admin/api";
import { mutateStore } from "@/lib/admin/store";
import type {
  AdminOrder,
  OrderFulfilmentStatus,
  OrderStatus,
} from "@/lib/admin/types";
import { dispatchOrderConfirmation } from "@/lib/order-notifications";
import { sendOrderStatusUpdateNotifications } from "@/lib/outgoing-messages";

const PAYMENT_STATUSES: OrderStatus[] = ["pending", "paid", "failed", "cancelled"];
const FULFILMENT_STATUSES: OrderFulfilmentStatus[] = ["not_picked_up", "picked_up"];

/**
 * Validates an M-Pesa transaction receipt code (typically 10 uppercase alphanumeric
 * characters containing both letters and digits, e.g. SJL8K4P9QW) or an exact match
 * against the order's recorded Daraja checkout/payment reference.
 */
function isValidTransactionCode(
  rawCode: string,
  order: AdminOrder,
): { valid: boolean; normalized: string } {
  const trimmed = rawCode.trim();
  if (!trimmed) return { valid: false, normalized: "" };

  // Allow exact match against existing Daraja checkoutRequestId / paymentReference
  if (
    (order.checkoutRequestId &&
      trimmed.toLowerCase() === order.checkoutRequestId.toLowerCase()) ||
    (order.paymentReference &&
      trimmed.toLowerCase() === order.paymentReference.toLowerCase())
  ) {
    return { valid: true, normalized: trimmed };
  }

  const upper = trimmed.toUpperCase();
  const isMpesaReceipt = /^(?=.*[A-Z])(?=.*\d)[A-Z0-9]{8,14}$/.test(upper);
  return { valid: isMpesaReceipt, normalized: upper };
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  try {
    const unauthorized = await requireAdmin();
    if (unauthorized) return unauthorized;

    const { id } = await params;
    const body = await readJson(request);
    const nextPaymentStatus = asString(body.status) as OrderStatus | null;
    const nextFulfilmentStatus = asString(
      body.fulfilmentStatus,
    ) as OrderFulfilmentStatus | null;
    const rawTransactionCode = asString(body.transactionCode) ?? "";

    if (!nextPaymentStatus && !nextFulfilmentStatus) {
      return fail("Provide either a fulfilment status or a payment update.");
    }
    if (nextPaymentStatus && !PAYMENT_STATUSES.includes(nextPaymentStatus)) {
      return fail("Invalid payment status.");
    }
    if (
      nextFulfilmentStatus &&
      !FULFILMENT_STATUSES.includes(nextFulfilmentStatus)
    ) {
      return fail("Invalid pickup status. Use 'picked_up' or 'not_picked_up'.");
    }

    const now = new Date().toISOString();
    let errorMessage: string | null = null;
    let errorStatus = 400;
    let newlyPaid = false;
    let newlyCancelled = false;
    let newlyFailed = false;
    let newlyPickedUp = false;

    const order = await mutateStore((store) => {
      const target = store.orders.find((entry) => entry.id === id);
      if (!target) return null;

      // 1. Validate & apply payment status transitions
      if (nextPaymentStatus && nextPaymentStatus !== target.status) {
        if (target.status === "paid") {
          errorMessage =
            "Paid orders are locked and their payment status cannot be changed.";
          errorStatus = 400;
          return target;
        }

        if (nextPaymentStatus === "paid") {
          const check = isValidTransactionCode(rawTransactionCode, target);
          if (!check.valid) {
            errorMessage =
              "A valid M-Pesa transaction code (e.g. SJL8K4P9QW) is required to verify and mark this order as paid.";
            errorStatus = 400;
            return target;
          }

          // If Daraja already stored a receipt number on this order, enforce exact match
          if (
            target.mpesaReceiptNumber &&
            target.mpesaReceiptNumber.toLowerCase() !==
              check.normalized.toLowerCase()
          ) {
            errorMessage =
              "Transaction code does not match the M-Pesa receipt recorded for this order.";
            errorStatus = 400;
            return target;
          }

          // Prevent reusing an M-Pesa transaction code from another paid order
          const duplicate = store.orders.find(
            (other) =>
              other.id !== target.id &&
              other.status === "paid" &&
              (other.mpesaReceiptNumber?.toLowerCase() ===
                check.normalized.toLowerCase() ||
                other.paymentReference?.toLowerCase() ===
                  check.normalized.toLowerCase()),
          );
          if (duplicate) {
            errorMessage = `Transaction code ${check.normalized} is already linked to order ${duplicate.reference}.`;
            errorStatus = 409;
            return target;
          }

          target.status = "paid";
          target.mpesaReceiptNumber = check.normalized;
          target.paymentReference = check.normalized;
          target.paymentMethod = target.paymentMethod ?? "mpesa";
          target.paidAt = target.paidAt || now;
          target.updatedAt = now;
          newlyPaid = true;
        } else {
          target.status = nextPaymentStatus;
          target.updatedAt = now;
          if (nextPaymentStatus === "cancelled") newlyCancelled = true;
          if (nextPaymentStatus === "failed") newlyFailed = true;
        }
      }

      // 2. Apply pickup / collection status updates
      if (nextFulfilmentStatus) {
        const wasPickedUp = target.fulfilmentStatus === "picked_up";
        target.fulfilmentStatus = nextFulfilmentStatus;
        target.pickedUpAt = nextFulfilmentStatus === "picked_up" ? now : null;
        target.updatedAt = now;
        if (!wasPickedUp && nextFulfilmentStatus === "picked_up") {
          newlyPickedUp = true;
        }
      }

      return { ...target };
    });

    if (!order) return fail("Order not found", 404);
    if (errorMessage) return fail(errorMessage, errorStatus);

    const requestOrigin = new URL(request.url).origin;

    if (newlyPaid && !order.confirmationSentAt) {
      try {
        await dispatchOrderConfirmation(order, requestOrigin);
      } catch (notifyErr) {
        console.warn(
          "[admin/orders] Confirmation dispatch failed:",
          (notifyErr as Error)?.message,
        );
      }
    }

    if (newlyPickedUp) {
      void sendOrderStatusUpdateNotifications({
        order,
        type: "picked_up",
        requestOrigin,
      }).catch((err) => {
        console.warn("[admin/orders] Picked-up notification failed:", (err as Error)?.message);
      });
    } else if (newlyCancelled) {
      void sendOrderStatusUpdateNotifications({
        order,
        type: "cancelled",
        requestOrigin,
      }).catch((err) => {
        console.warn("[admin/orders] Cancellation notification failed:", (err as Error)?.message);
      });
    } else if (newlyFailed) {
      void sendOrderStatusUpdateNotifications({
        order,
        type: "payment_failed",
        requestOrigin,
      }).catch((err) => {
        console.warn("[admin/orders] Payment-failed notification failed:", (err as Error)?.message);
      });
    }

    return ok({ order });
  } catch (error) {
    return handleError(error);
  }
}
