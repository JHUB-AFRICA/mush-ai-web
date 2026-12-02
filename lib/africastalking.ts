/**
 * Africa's Talking SMS Integration Helper
 *
 * Uses the official Africa's Talking REST Messaging API:
 * - Sandbox: https://api.sandbox.africastalking.com/version1/messaging
 * - Live:    https://api.africastalking.com/version1/messaging
 */

export interface SmsDispatchResult {
  sent: boolean;
  skipped?: boolean;
  messageId?: string;
  status?: string;
  error?: string;
}

/**
 * Normalize a Kenyan phone number into E.164 format (+254XXXXXXXXX).
 */
export function formatAfricasTalkingPhone(rawPhone: string): string | null {
  const digits = rawPhone.replace(/\D/g, "");
  if (/^254(7|1)\d{8}$/.test(digits)) {
    return `+${digits}`;
  }
  if (/^0(7|1)\d{8}$/.test(digits)) {
    return `+254${digits.slice(1)}`;
  }
  if (/^(7|1)\d{8}$/.test(digits)) {
    return `+254${digits}`;
  }
  return null;
}

export async function sendAfricasTalkingSms(params: {
  to: string;
  message: string;
}): Promise<SmsDispatchResult> {
  const apiKey = process.env.AFRICASTALKING_API_KEY?.trim();
  const username = (process.env.AFRICASTALKING_USERNAME || "sandbox").trim();
  const senderId = process.env.AFRICASTALKING_SENDER_ID?.trim();
  const isSandbox =
    process.env.AFRICASTALKING_ENVIRONMENT === "sandbox" ||
    username.toLowerCase() === "sandbox";

  const recipient = formatAfricasTalkingPhone(params.to);
  if (!recipient) {
    return { sent: false, error: `Invalid phone number for SMS: ${params.to}` };
  }

  if (!apiKey) {
    console.info(
      `[Africa's Talking] AFRICASTALKING_API_KEY not configured. Would send SMS to ${recipient}:\n${params.message}`,
    );
    return {
      sent: false,
      skipped: true,
      status: "Set AFRICASTALKING_API_KEY in .env.local to enable live SMS",
    };
  }

  const endpoint = isSandbox
    ? "https://api.sandbox.africastalking.com/version1/messaging"
    : "https://api.africastalking.com/version1/messaging";

  const formBody = new URLSearchParams({
    username,
    to: recipient,
    message: params.message,
  });

  if (senderId) {
    formBody.set("from", senderId);
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded",
        apiKey,
      },
      body: formBody.toString(),
      signal: controller.signal,
      cache: "no-store",
    });

    const data = (await res.json().catch(() => null)) as {
      SMSMessageData?: {
        Message?: string;
        Recipients?: Array<{
          statusCode?: number;
          number?: string;
          status?: string;
          messageId?: string;
        }>;
      };
    } | null;

    if (!res.ok) {
      return {
        sent: false,
        error:
          data?.SMSMessageData?.Message ||
          `Africa's Talking API returned HTTP ${res.status}`,
      };
    }

    const firstRecipient = data?.SMSMessageData?.Recipients?.[0];
    const okStatus =
      firstRecipient?.statusCode === 101 ||
      firstRecipient?.statusCode === 100 ||
      firstRecipient?.status?.toLowerCase() === "success";

    if (!okStatus && firstRecipient) {
      return {
        sent: false,
        status: firstRecipient.status,
        error: `SMS delivery rejected: ${firstRecipient.status ?? "Unknown error"}`,
      };
    }

    return {
      sent: true,
      messageId: firstRecipient?.messageId,
      status: firstRecipient?.status ?? data?.SMSMessageData?.Message ?? "Sent",
    };
  } catch (err) {
    return {
      sent: false,
      error: err instanceof Error ? err.message : "Failed to reach Africa's Talking",
    };
  } finally {
    clearTimeout(timeoutId);
  }
}
