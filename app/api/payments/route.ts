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
import { initiateStkPush } from "@/lib/mpesa";
import { mutateStore } from "@/lib/admin/store";

type PaymentMethod = "mpesa" | "card";

type CreatedPayment = {
  id: string;
  orderId: string;
  method: PaymentMethod;
  status: string;
  amount: number;
  currency: string;
  reference: string;
  checkoutRequestId?: string;
  customerMessage?: string;
  simulated?: boolean;
  createdAt: string;
};

/**
 * POST /api/payments — record a payment and trigger Daraja STK Push for M-Pesa.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const body = await readJson(request);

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

    let normalisedPhone: string | null = null;
    if (method === "mpesa") {
      normalisedPhone = normalisePhone(phone ?? "");
      if (!normalisedPhone) {
        throw new ApiError(
          400,
          "A valid Kenyan phone number (e.g. 0712345678) is required for M-Pesa",
        );
      }
    }

    let amount = rawAmount ?? 0;
    let orderCurrency = "KES";

    // Try reading order from Postgres if available
    try {
      const order = await queryOne<{
        id: string;
        status: string;
        total: string | number;
        currency: string;
      }>(
        "SELECT id, status, total, currency FROM orders WHERE id = $1 FOR UPDATE",
        [orderId],
      );
      if (order) {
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
      // Database not available, use rawAmount provided by trusted order creation
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      throw new ApiError(400, "Payment amount must be greater than zero");
    }

    // Initiate Daraja STK Push
    const stkResult = await initiateStkPush({
      phone: normalisedPhone ?? phone ?? "",
      amount,
      orderId,
      accountReference: `ORD-${orderId.slice(0, 6)}`,
      transactionDesc: "MushAI Order",
    });

    const isSimulated = Boolean(stkResult.simulated);
    const reference =
      stkResult.CheckoutRequestID ||
      `MPESA-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

    // If simulated in dev without credentials, mark completed directly.
    // If live Daraja STK push, mark pending until webhook arrives.
    const initialStatus = isSimulated ? "completed" : "pending";
    const paymentId = `pay-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const createdAt = new Date().toISOString();

    // Try PostgreSQL payment record
    try {
      await withTransaction(async (client) => {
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
            reference,
          ],
        );

        if (initialStatus === "completed") {
          await client.query("UPDATE orders SET status = 'paid' WHERE id = $1", [
            orderId,
          ]);
        }
      });
    } catch {
      // If Postgres is not running, update admin-store.json
      try {
        await mutateStore((store) => {
          const ord = store.orders.find((o) => o.id === orderId);
          if (ord && initialStatus === "completed") {
            ord.paymentStatus = "paid";
            ord.status = "confirmed";
          }
        });
      } catch (storeErr) {
        console.warn("[payments] Local store update skipped:", (storeErr as Error)?.message);
      }
    }

    return ok(
      {
        payment: {
          id: paymentId,
          orderId,
          method,
          status: initialStatus,
          amount,
          currency: orderCurrency,
          reference,
          checkoutRequestId: stkResult.CheckoutRequestID,
          customerMessage:
            stkResult.CustomerMessage ||
            "STK push sent. Please check your phone to enter your PIN.",
          simulated: isSimulated,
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
 * GET /api/payments?id=… or ?orderId=… — look up payment status
 */
export async function GET(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url);
    const id = url.searchParams.get("id");
    const orderId = url.searchParams.get("orderId");

    if (!id && !orderId) {
      return fail("Missing ?id= or ?orderId= query parameter");
    }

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
            createdAt: row.created_at.toISOString(),
          },
        });
      }
    } catch {
      // Fallback
    }

    return fail("Payment not found", 404);
  } catch (error) {
    return handleError(error);
  }
}
