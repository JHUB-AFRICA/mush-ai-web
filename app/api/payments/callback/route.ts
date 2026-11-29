import { withTransaction } from "@/lib/db";
import { handleError, ok, readJson } from "@/lib/api";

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
 * POST /api/payments/callback
 *
 * Webhook called by Safaricom Daraja when the user completes or cancels the STK prompt.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const data = (await readJson(request)) as DarajaCallbackBody;
    const stk = data?.Body?.stkCallback;

    if (!stk) {
      return ok({ received: true, error: "Invalid Daraja callback structure" });
    }

    const { CheckoutRequestID, ResultCode, ResultDesc, CallbackMetadata } = stk;

    // ResultCode 0 = Success. Anything else = Failed / Cancelled / Timeout.
    const isSuccess = ResultCode === 0;

    let mpesaReceiptNumber: string | null = null;
    let transactionDate: string | null = null;
    let phoneNumber: string | null = null;

    if (CallbackMetadata?.Item) {
      for (const item of CallbackMetadata.Item) {
        if (item.Name === "MpesaReceiptNumber" && item.Value) {
          mpesaReceiptNumber = String(item.Value);
        } else if (item.Name === "TransactionDate" && item.Value) {
          transactionDate = String(item.Value);
        } else if (item.Name === "PhoneNumber" && item.Value) {
          phoneNumber = String(item.Value);
        }
      }
    }

    console.info(
      `[Daraja Webhook] CheckoutID: ${CheckoutRequestID}, ResultCode: ${ResultCode}, Desc: ${ResultDesc}`,
    );

    await withTransaction(async (client) => {
      // Find matching payment row by CheckoutRequestID (stored in reference or matched)
      const res = await client.query<{ id: string; order_id: string }>(
        `SELECT id, order_id FROM payments WHERE reference = $1`,
        [CheckoutRequestID],
      );

      const payment = res.rows[0];
      if (!payment) {
        console.warn(`[Daraja Webhook] No payment found for CheckoutID: ${CheckoutRequestID}`);
        return;
      }

      if (isSuccess) {
        // Update payment to completed and record receipt
        await client.query(
          `UPDATE payments 
           SET status = 'completed', 
               reference = COALESCE($1, reference),
               updated_at = now() 
           WHERE id = $2`,
          [mpesaReceiptNumber, payment.id],
        );

        // Mark the order as paid
        await client.query(
          `UPDATE orders SET status = 'paid', updated_at = now() WHERE id = $1`,
          [payment.order_id],
        );
      } else {
        // Mark payment as failed
        await client.query(
          `UPDATE payments 
           SET status = 'failed', 
               updated_at = now() 
           WHERE id = $1`,
          [payment.id],
        );
      }
    });

    return ok({ ResultCode: 0, ResultDesc: "Accepted" });
  } catch (error) {
    return handleError(error);
  }
}
