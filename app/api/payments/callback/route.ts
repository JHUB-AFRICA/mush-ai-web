import { withTransaction } from "@/lib/db";
import { handleError, ok, readJson } from "@/lib/api";
import { mutateStore } from "@/lib/admin/store";
import { dispatchOrderConfirmation } from "@/lib/order-notifications";
import { sendOrderStatusUpdateNotifications } from "@/lib/outgoing-messages";
import type { AdminOrder } from "@/lib/admin/types";

interface DarajaCallbackMetadataItem {
  Name: string;
  Value?: string | number;
}

interface DarajaCallbackBody {
  Body?: {
    stkCallback?: {
      MerchantRequestID: string;
      CheckoutRequestID: string;
      ResultCode: number;
      ResultDesc: string;
      CallbackMetadata?: {
        Item: DarajaCallbackMetadataItem[];
      };
    };
  };
}

/**
 * Converts Safaricom's YYYYMMDDHHmmss EAT timestamp to an ISO string.
 */
function parseDarajaTransactionDate(raw: string | null): string {
  if (!raw || !/^\d{14}$/.test(raw)) {
    return new Date().toISOString();
  }
  const year = raw.slice(0, 4);
  const month = raw.slice(4, 6);
  const day = raw.slice(6, 8);
  const hour = raw.slice(8, 10);
  const minute = raw.slice(10, 12);
  const second = raw.slice(12, 14);
  const parsed = new Date(`${year}-${month}-${day}T${hour}:${minute}:${second}+03:00`);
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
}

/**
 * POST /api/payments/callback
 *
 * Webhook called by Safaricom Daraja when the customer completes or cancels
 * the M-Pesa STK prompt. Updates both Postgres (if running) and admin-store.json,
 * then dispatches WhatsApp + receipt email on success.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const requestOrigin = new URL(request.url).origin;
    const data = (await readJson(request)) as DarajaCallbackBody;
    const stk = data?.Body?.stkCallback;

    if (!stk) {
      return ok({ received: true, error: "Invalid Daraja callback structure" });
    }

    const { CheckoutRequestID, ResultCode, ResultDesc, CallbackMetadata } = stk;
    const isSuccess = ResultCode === 0;

    let mpesaReceiptNumber: string | null = null;
    let transactionDate: string | null = null;

    if (CallbackMetadata?.Item) {
      for (const item of CallbackMetadata.Item) {
        if (item.Name === "MpesaReceiptNumber" && item.Value) {
          mpesaReceiptNumber = String(item.Value);
        } else if (item.Name === "TransactionDate" && item.Value) {
          transactionDate = String(item.Value);
        }
      }
    }

    const paidAt = parseDarajaTransactionDate(transactionDate);

    console.info(
      `[Daraja Webhook] CheckoutID: ${CheckoutRequestID}, ResultCode: ${ResultCode}, Receipt: ${mpesaReceiptNumber ?? "n/a"}, Desc: ${ResultDesc}`,
    );

    // 1. Update Postgres if available
    try {
      await withTransaction(async (client) => {
        const res = await client.query<{ id: string; order_id: string }>(
          `SELECT id, order_id FROM payments WHERE reference = $1`,
          [CheckoutRequestID],
        );

        const payment = res.rows[0];
        if (!payment) return;

        if (isSuccess) {
          await client.query(
            `UPDATE payments
             SET status = 'completed',
                 reference = COALESCE($1, reference),
                 updated_at = now()
             WHERE id = $2`,
            [mpesaReceiptNumber, payment.id],
          );
          await client.query(
            `UPDATE orders SET status = 'paid', updated_at = now() WHERE id = $1`,
            [payment.order_id],
          );
        } else {
          await client.query(
            `UPDATE payments SET status = 'failed', updated_at = now() WHERE id = $1`,
            [payment.id],
          );
          await client.query(
            `UPDATE orders SET status = 'failed', updated_at = now() WHERE id = $1`,
            [payment.order_id],
          );
        }
      });
    } catch (dbErr) {
      console.warn(
        "[Daraja Webhook] Postgres update skipped:",
        (dbErr as Error)?.message,
      );
    }

    // 2. Update admin-store.json with exact MpesaReceiptNumber & paidAt
    let confirmedOrder: AdminOrder | null = null;
    let failedOrder: AdminOrder | null = null;
    try {
      await mutateStore((store) => {
        const ord = store.orders.find(
          (o) =>
            o.checkoutRequestId === CheckoutRequestID ||
            o.paymentReference === CheckoutRequestID,
        );
        if (!ord) return;

        ord.updatedAt = new Date().toISOString();
        if (isSuccess) {
          ord.status = "paid";
          ord.paymentMethod = "mpesa";
          ord.paidAt = paidAt;
          if (mpesaReceiptNumber) {
            ord.mpesaReceiptNumber = mpesaReceiptNumber;
            ord.paymentReference = mpesaReceiptNumber;
          }
          confirmedOrder = { ...ord };
        } else {
          ord.status = "failed";
          failedOrder = { ...ord };
        }
      });
    } catch (storeErr) {
      console.warn(
        "[Daraja Webhook] Local store update failed:",
        (storeErr as Error)?.message,
      );
    }

    // 3. Send WhatsApp + Email Receipt once confirmed, or payment-failed retry notice
    if (isSuccess && confirmedOrder) {
      await dispatchOrderConfirmation(confirmedOrder, requestOrigin);
    } else if (!isSuccess && failedOrder) {
      void sendOrderStatusUpdateNotifications({
        order: failedOrder,
        type: "payment_failed",
        requestOrigin,
      }).catch((err) => {
        console.warn("[Daraja Webhook] Payment-failed notice error:", (err as Error)?.message);
      });
    }

    return ok({ ResultCode: 0, ResultDesc: "Accepted" });
  } catch (error) {
    return handleError(error);
  }
}
