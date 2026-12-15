import { queryOne, withTransaction } from "@/lib/db";
import {
  ApiError,
  asNumber,
  asString,
  fail,
  handleError,
  normalisePhone,
  ok,
  readJson,
} from "@/lib/api";
import { initiateStkPush, queryStkPushStatus } from "@/lib/mpesa";
import { mutateStore, readStore } from "@/lib/admin/store";
import { dispatchOrderConfirmation } from "@/lib/order-notifications";
import type { AdminOrder } from "@/lib/admin/types";

type PaymentMethod = "mpesa" | "card";

type CreatedPayment = {
  id: string;
  orderId: string;
  orderReference?: string;
  method: PaymentMethod;
  status: string;
  amount: number;
  currency: string;
  reference: string;
  transactionCode?: string;
  checkoutRequestId?: string;
  customerMessage?: string;
  simulated?: boolean;
  paidAt?: string | null;
  createdAt: string;
};

function generateSimReceiptCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 7; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `SMK${suffix}`;
}

/**
 * POST /api/payments — trigger Daraja M-Pesa STK Push for an order.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const body = await readJson(request);
    const requestOrigin = new URL(request.url).origin;

    const orderId = asString(body.orderId);
    const method = asString(body.method)?.toLowerCase();
    const rawAmount = asNumber(body.amount);
    const phone = asString(body.phone);

    if (!orderId) throw new ApiError(400, "orderId is required");
    if (method !== "mpesa" && method !== "card") {
      throw new ApiError(400, "method must be 'mpesa' or 'card'");
    }

    if (method === "card") {
      throw new ApiError(
        400,
        "Card payments are currently under integration. Please use M-Pesa STK Push.",
      );
    }

    const normalisedPhone = normalisePhone(phone ?? "");
    if (!normalisedPhone) {
      throw new ApiError(
        400,
        "A valid Kenyan phone number (e.g. 0712345678) is required for M-Pesa",
      );
    }

    let amount = rawAmount ?? 0;
    let orderCurrency = "KES";
    let orderReference = `SM-${orderId.slice(-5).toUpperCase()}`;

    // Check local admin store first (<1ms) so STK Push isn't delayed by DB latency
    const localStore = await readStore();
    const localOrder = localStore.orders.find((o) => o.id === orderId);
    let foundOrder = false;

    if (localOrder) {
      foundOrder = true;
      if (localOrder.status === "cancelled") {
        throw new ApiError(409, "This order has been cancelled");
      }
      if (localOrder.status === "paid") {
        throw new ApiError(409, "This order has already been paid");
      }
      amount = localOrder.total;
      orderCurrency = localOrder.currency || "KES";
      orderReference = localOrder.reference;
    } else {
      // Only query Postgres if order isn't in local store
      try {
        const order = await queryOne<{
          id: string;
          status: string;
          total: string | number;
          currency: string;
        }>(
          "SELECT id, status, total, currency FROM orders WHERE id = $1",
          [orderId],
        );
        if (order) {
          foundOrder = true;
          if (order.status === "cancelled") {
            throw new ApiError(409, "This order has been cancelled");
          }
          if (order.status === "paid") {
            throw new ApiError(409, "This order has already been paid");
          }
          amount = Number(order.total);
          orderCurrency = order.currency;
        }
      } catch (dbErr) {
        if (dbErr instanceof ApiError) throw dbErr;
      }
    }
    void foundOrder;

    if (!Number.isFinite(amount) || amount <= 0) {
      throw new ApiError(400, "Payment amount must be greater than zero");
    }

    // Trigger Daraja STK Push (surfaces real errors instead of silently faking)
    let stkResult;
    try {
      stkResult = await initiateStkPush({
        phone: normalisedPhone,
        amount,
        orderId,
        accountReference: orderReference,
        transactionDesc: "SmartMushroom",
      });
    } catch (mpesaErr) {
      const message =
        mpesaErr instanceof Error
          ? mpesaErr.message
          : "Could not send M-Pesa STK Push";
      throw new ApiError(502, `M-Pesa STK Push failed: ${message}`);
    }

    const isSimulated = Boolean(stkResult.simulated);
    const checkoutRequestId =
      stkResult.CheckoutRequestID ||
      `MPESA-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

    const initialStatus = isSimulated ? "completed" : "pending";
    const txCode = isSimulated ? generateSimReceiptCode() : undefined;
    const reference = txCode || checkoutRequestId;
    const paymentId = `pay-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const createdAt = new Date().toISOString();
    const paidAt = isSimulated ? createdAt : null;

    // Persist in Postgres asynchronously so we return the STK response immediately
    void withTransaction(async (client) => {
      await client.query(
        `INSERT INTO payments (order_id, method, status, amount, currency, phone, reference)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          orderId,
          method,
          initialStatus,
          amount.toFixed(2),
          orderCurrency,
          normalisedPhone,
          checkoutRequestId,
        ],
      );

      if (initialStatus === "completed") {
        await client.query(
          "UPDATE orders SET status = 'paid', updated_at = now() WHERE id = $1",
          [orderId],
        );
      }
    }).catch(() => {
      // Postgres offline — admin-store.json update below handles persistence
    });

    // Persist in admin-store.json
    let updatedOrder: AdminOrder | null = null;
    try {
      updatedOrder = await mutateStore((store) => {
        const ord = store.orders.find((o) => o.id === orderId);
        if (!ord) return null;
        ord.paymentMethod = "mpesa";
        ord.checkoutRequestId = checkoutRequestId;
        ord.paymentReference = reference;
        ord.updatedAt = createdAt;
        if (initialStatus === "completed") {
          ord.status = "paid";
          ord.mpesaReceiptNumber = txCode ?? reference;
          ord.paidAt = paidAt;
        }
        return { ...ord };
      });
    } catch (storeErr) {
      console.warn(
        "[payments] Local store update skipped:",
        (storeErr as Error)?.message,
      );
    }

    // If immediately completed (simulation mode), send WhatsApp & Email receipt now
    if (initialStatus === "completed" && updatedOrder) {
      void dispatchOrderConfirmation(updatedOrder, requestOrigin);
    }

    return ok(
      {
        payment: {
          id: paymentId,
          orderId,
          orderReference,
          method,
          status: initialStatus,
          amount,
          currency: orderCurrency,
          reference,
          transactionCode: txCode,
          checkoutRequestId,
          customerMessage:
            stkResult.CustomerMessage ||
            "STK push sent. Please check your phone and enter your M-Pesa PIN.",
          simulated: isSimulated,
          paidAt,
          createdAt,
        } satisfies CreatedPayment,
      },
      201,
    );
  } catch (error) {
    return handleError(error);
  }
}

/**
 * GET /api/payments?orderId=… — check live M-Pesa payment status.
 * Polls Daraja STK Push Query when pending so local/production checkouts
 * confirm payment reliably without waiting solely on async webhooks.
 */
export async function GET(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url);
    const requestOrigin = url.origin;
    const id = url.searchParams.get("id");
    const orderId = url.searchParams.get("orderId");

    if (!id && !orderId) {
      return fail("Missing ?id= or ?orderId= query parameter");
    }

    // 1. Check admin-store.json first for order & checkoutRequestId
    const store = await readStore();
    const localOrder = orderId
      ? store.orders.find((o) => o.id === orderId)
      : undefined;

    if (localOrder) {
      // Already confirmed as paid (either by Daraja callback or previous query)
      if (localOrder.status === "paid") {
        void dispatchOrderConfirmation(localOrder, requestOrigin);
        return ok({
          payment: {
            id: localOrder.checkoutRequestId || localOrder.id,
            orderId: localOrder.id,
            orderReference: localOrder.reference,
            method: localOrder.paymentMethod ?? "mpesa",
            status: "completed",
            amount: localOrder.total,
            currency: localOrder.currency || "KES",
            reference:
              localOrder.mpesaReceiptNumber ||
              localOrder.paymentReference ||
              localOrder.reference,
            transactionCode:
              localOrder.mpesaReceiptNumber ||
              localOrder.paymentReference ||
              localOrder.reference,
            checkoutRequestId: localOrder.checkoutRequestId ?? undefined,
            paidAt: localOrder.paidAt || localOrder.updatedAt,
            createdAt: localOrder.createdAt,
          },
        });
      }

      if (localOrder.status === "failed" || localOrder.status === "cancelled") {
        return ok({
          payment: {
            id: localOrder.checkoutRequestId || localOrder.id,
            orderId: localOrder.id,
            orderReference: localOrder.reference,
            method: localOrder.paymentMethod ?? "mpesa",
            status: "failed",
            amount: localOrder.total,
            currency: localOrder.currency || "KES",
            reference: localOrder.paymentReference || localOrder.reference,
            resultDesc: "M-Pesa payment was not completed or was cancelled.",
            createdAt: localOrder.createdAt,
          },
        });
      }

      // Order is still pending — query Daraja directly if we have a CheckoutRequestID
      if (localOrder.checkoutRequestId) {
        let queryResult;
        try {
          queryResult = await queryStkPushStatus(
            localOrder.checkoutRequestId,
          );
        } catch (queryErr) {
          console.warn(
            "[payments] Daraja status query error (keeping pending):",
            (queryErr as Error)?.message,
          );
          return ok({
            payment: {
              id: localOrder.checkoutRequestId,
              orderId: localOrder.id,
              orderReference: localOrder.reference,
              method: "mpesa",
              status: "pending",
              amount: localOrder.total,
              currency: localOrder.currency || "KES",
              reference: localOrder.checkoutRequestId,
              checkoutRequestId: localOrder.checkoutRequestId,
              resultDesc: "Waiting for M-Pesa confirmation…",
              createdAt: localOrder.createdAt,
            },
          });
        }

        if (queryResult.status === "completed") {
          const paidAt = new Date().toISOString();
          const finalOrder = await mutateStore((draft) => {
            const ord = draft.orders.find((o) => o.id === localOrder.id);
            if (!ord) return null;
            ord.status = "paid";
            ord.paymentMethod = "mpesa";
            ord.paidAt = ord.paidAt || paidAt;
            ord.updatedAt = paidAt;
            // Keep MpesaReceiptNumber if callback already populated it
            if (!ord.mpesaReceiptNumber) {
              ord.mpesaReceiptNumber =
                ord.paymentReference || localOrder.checkoutRequestId!;
            }
            return { ...ord };
          });

          // Sync to Postgres if available
          try {
            await withTransaction(async (client) => {
              await client.query(
                `UPDATE payments SET status = 'completed', updated_at = now()
                 WHERE order_id = $1`,
                [localOrder.id],
              );
              await client.query(
                `UPDATE orders SET status = 'paid', updated_at = now() WHERE id = $1`,
                [localOrder.id],
              );
            });
          } catch {
            // Postgres offline
          }

          if (finalOrder) {
            // Dispatch WhatsApp + Email receipt in the background so checkout redirects instantly
            void dispatchOrderConfirmation(finalOrder, requestOrigin).catch(
              (notifyErr) => {
                console.warn(
                  "[payments] Confirmation dispatch error:",
                  (notifyErr as Error)?.message,
                );
              },
            );
          }

          const receiptCode =
            finalOrder?.mpesaReceiptNumber ||
            finalOrder?.paymentReference ||
            localOrder.checkoutRequestId;

          return ok({
            payment: {
              id: localOrder.checkoutRequestId,
              orderId: localOrder.id,
              orderReference: localOrder.reference,
              method: "mpesa",
              status: "completed",
              amount: localOrder.total,
              currency: localOrder.currency || "KES",
              reference: receiptCode,
              transactionCode: receiptCode,
              checkoutRequestId: localOrder.checkoutRequestId,
              resultDesc: queryResult.resultDesc,
              paidAt: finalOrder?.paidAt || paidAt,
              createdAt: localOrder.createdAt,
            },
          });
        }

        if (queryResult.status === "failed") {
          await mutateStore((draft) => {
            const ord = draft.orders.find((o) => o.id === localOrder.id);
            if (ord && ord.status === "pending") {
              ord.status = "failed";
              ord.updatedAt = new Date().toISOString();
            }
          });

          return ok({
            payment: {
              id: localOrder.checkoutRequestId,
              orderId: localOrder.id,
              orderReference: localOrder.reference,
              method: "mpesa",
              status: "failed",
              amount: localOrder.total,
              currency: localOrder.currency || "KES",
              reference: localOrder.checkoutRequestId,
              resultDesc: queryResult.resultDesc,
              createdAt: localOrder.createdAt,
            },
          });
        }

        return ok({
          payment: {
            id: localOrder.checkoutRequestId,
            orderId: localOrder.id,
            orderReference: localOrder.reference,
            method: "mpesa",
            status: "pending",
            amount: localOrder.total,
            currency: localOrder.currency || "KES",
            reference: localOrder.checkoutRequestId,
            checkoutRequestId: localOrder.checkoutRequestId,
            resultDesc: queryResult.resultDesc,
            createdAt: localOrder.createdAt,
          },
        });
      }
    }

    // 2. Fallback to Postgres lookup
    try {
      const row = id
        ? await queryOne<{
          id: string;
          order_id: string;
          method: string;
          status: string;
          amount: string | number;
          currency: string;
          phone: string | null;
          reference: string | null;
          created_at: Date;
        }>(
          `SELECT id, order_id, method, status, amount, currency, phone, reference, created_at
             FROM payments WHERE id = $1`,
          [id],
        )
        : await queryOne<{
          id: string;
          order_id: string;
          method: string;
          status: string;
          amount: string | number;
          currency: string;
          phone: string | null;
          reference: string | null;
          created_at: Date;
        }>(
          `SELECT id, order_id, method, status, amount, currency, phone, reference, created_at
             FROM payments WHERE order_id = $1 ORDER BY created_at DESC LIMIT 1`,
          [orderId],
        );

      if (row) {
        return ok({
          payment: {
            id: row.id,
            orderId: row.order_id,
            method: row.method,
            status: row.status,
            amount: Number(row.amount),
            currency: row.currency,
            phone: row.phone,
            reference: row.reference,
            transactionCode: row.reference,
            createdAt: row.created_at.toISOString(),
          },
        });
      }
    } catch {
      // Postgres offline
    }

    return fail("Payment not found", 404);
  } catch (error) {
    return handleError(error);
  }
}
