/**
 * Safaricom Daraja M-Pesa Integration Helper
 *
 * Supports:
 * - OAuth access token generation
 * - Lipa na M-Pesa Online STK Push (`processrequest`)
 * - Real-time STK Push Query (`stkpushquery/v1/query`) so checkout can verify
 *   payment completion even when running locally without a public callback tunnel.
 */

export interface DarajaConfig {
  consumerKey: string;
  consumerSecret: string;
  passkey: string;
  shortcode: string;
  callbackUrl: string;
  environment: "sandbox" | "production";
}

export interface StkPushParams {
  phone: string;
  amount: number;
  orderId: string;
  accountReference?: string;
  transactionDesc?: string;
}

export interface StkPushResponse {
  MerchantRequestID?: string;
  CheckoutRequestID?: string;
  ResponseCode?: string;
  ResponseDescription?: string;
  CustomerMessage?: string;
  errorCode?: string;
  errorMessage?: string;
  simulated?: boolean;
}

export interface StkQueryResult {
  status: "pending" | "completed" | "failed";
  resultCode?: string;
  resultDesc?: string;
  checkoutRequestId: string;
}

export function getDarajaConfig(): DarajaConfig | null {
  if (process.env.MPESA_SIMULATE === "true") {
    return null;
  }

  const consumerKey = process.env.MPESA_CONSUMER_KEY?.trim();
  const consumerSecret = process.env.MPESA_CONSUMER_SECRET?.trim();
  const passkey = process.env.MPESA_PASSKEY?.trim();
  const shortcode = (process.env.MPESA_SHORTCODE || "174379").trim();
  const callbackUrl = (
    process.env.MPESA_CALLBACK_URL ||
    (process.env.NEXT_PUBLIC_APP_URL
      ? `${process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/api/payments/callback`
      : "https://smartmushroom.co.ke/api/payments/callback")
  ).trim();
  const environment =
    process.env.MPESA_ENVIRONMENT === "production" ? "production" : "sandbox";

  if (!consumerKey || !consumerSecret || !passkey) {
    return null;
  }

  return {
    consumerKey,
    consumerSecret,
    passkey,
    shortcode,
    callbackUrl,
    environment,
  };
}

function getBaseUrl(environment: "sandbox" | "production"): string {
  return environment === "production"
    ? "https://api.safaricom.co.ke"
    : "https://sandbox.safaricom.co.ke";
}

/**
 * Format timestamp as YYYYMMDDHHmmss in East Africa Time (UTC+3),
 * as required by Safaricom Daraja.
 */
function getTimestamp(): string {
  const now = new Date();
  const eatMs = now.getTime() + 3 * 60 * 60 * 1000;
  const eat = new Date(eatMs);
  const pad = (n: number) => n.toString().padStart(2, "0");
  return (
    eat.getUTCFullYear().toString() +
    pad(eat.getUTCMonth() + 1) +
    pad(eat.getUTCDate()) +
    pad(eat.getUTCHours()) +
    pad(eat.getUTCMinutes()) +
    pad(eat.getUTCSeconds())
  );
}

/**
 * Format Kenyan phone number to 254XXXXXXXXX required by Safaricom.
 */
export function formatDarajaPhone(rawPhone: string): string {
  let cleaned = rawPhone.replace(/\D/g, "");
  if (cleaned.startsWith("0")) {
    cleaned = "254" + cleaned.slice(1);
  } else if (cleaned.startsWith("7") || cleaned.startsWith("1")) {
    cleaned = "254" + cleaned;
  }
  return cleaned;
}

/**
 * In-memory Daraja OAuth token cache so 3-second payment status polling
 * doesn't hammer `/oauth/v1/generate` and trigger rate limits or 500 errors.
 */
let cachedOAuthToken: {
  cacheKey: string;
  token: string;
  expiresAt: number;
} | null = null;

/**
 * Obtain an OAuth access token from Safaricom Daraja (cached until ~60s before expiry).
 */
async function getAccessToken(
  config: DarajaConfig,
  forceRefresh = false,
): Promise<string> {
  const cacheKey = `${config.environment}:${config.consumerKey}`;
  if (
    !forceRefresh &&
    cachedOAuthToken &&
    cachedOAuthToken.cacheKey === cacheKey &&
    Date.now() < cachedOAuthToken.expiresAt
  ) {
    return cachedOAuthToken.token;
  }

  const baseUrl = getBaseUrl(config.environment);
  const auth = Buffer.from(
    `${config.consumerKey}:${config.consumerSecret}`,
  ).toString("base64");

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetch(
      `${baseUrl}/oauth/v1/generate?grant_type=client_credentials`,
      {
        method: "GET",
        headers: {
          Authorization: `Basic ${auth}`,
          Accept: "application/json",
        },
        signal: controller.signal,
        cache: "no-store",
      },
    );

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(
        `Daraja OAuth failed (${res.status}): ${errText || "Check MPESA_CONSUMER_KEY and MPESA_CONSUMER_SECRET"}`,
      );
    }

    const data = (await res.json()) as {
      access_token?: string;
      expires_in?: string | number;
    };
    if (!data.access_token) {
      throw new Error("Daraja OAuth did not return an access_token");
    }

    const expiresInSec = Number(data.expires_in) || 3599;
    cachedOAuthToken = {
      cacheKey,
      token: data.access_token,
      expiresAt: Date.now() + Math.max(60, expiresInSec - 60) * 1000,
    };

    return data.access_token;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Trigger Lipa na M-Pesa Online STK Push (`processrequest`).
 * Throws a descriptive error if Daraja rejects the request so checkout never
 * falsely marks an order paid or clears the customer's cart.
 */
export async function initiateStkPush(
  params: StkPushParams,
): Promise<StkPushResponse> {
  const config = getDarajaConfig();

  if (!config) {
    console.info(
      "[Daraja] Running in simulation mode (MPESA_SIMULATE=true or credentials unset).",
    );
    return {
      MerchantRequestID: `SIM-MR-${Date.now()}`,
      CheckoutRequestID: `SIM-CR-${Date.now()}`,
      ResponseCode: "0",
      ResponseDescription:
        "Success. Request accepted for processing (simulated)",
      CustomerMessage:
        "Simulated M-Pesa prompt accepted. Confirming your receipt.",
      simulated: true,
    };
  }

  const token = await getAccessToken(config);
  const timestamp = getTimestamp();
  const password = Buffer.from(
    `${config.shortcode}${config.passkey}${timestamp}`,
  ).toString("base64");

  const formattedPhone = formatDarajaPhone(params.phone);
  if (!/^254(7|1)\d{8}$/.test(formattedPhone)) {
    throw new Error(
      "Invalid M-Pesa phone number. Use a Kenyan number like 0712345678 or 254712345678.",
    );
  }

  const baseUrl = getBaseUrl(config.environment);
  const intAmount = Math.max(1, Math.round(params.amount));

  const payload = {
    BusinessShortCode: config.shortcode,
    Password: password,
    Timestamp: timestamp,
    TransactionType: "CustomerPayBillOnline",
    Amount: intAmount,
    PartyA: formattedPhone,
    PartyB: config.shortcode,
    PhoneNumber: formattedPhone,
    CallBackURL: config.callbackUrl,
    AccountReference: (
      params.accountReference || `SM-${params.orderId.slice(-6).toUpperCase()}`
    ).slice(0, 12),
    TransactionDesc: (params.transactionDesc || "SmartMushroom").slice(0, 13),
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);

  try {
    const res = await fetch(`${baseUrl}/mpesa/stkpush/v1/processrequest`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
      cache: "no-store",
    });

    const data = (await res.json().catch(() => ({}))) as StkPushResponse;

    if (!res.ok || (data.ResponseCode && data.ResponseCode !== "0")) {
      const reason =
        data.errorMessage ||
        data.ResponseDescription ||
        data.CustomerMessage ||
        `Daraja STK Push failed with HTTP ${res.status}`;
      throw new Error(reason);
    }

    return data;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Query live status of a Lipa na M-Pesa Online STK Push request.
 */
export async function queryStkPushStatus(
  checkoutRequestId: string,
): Promise<StkQueryResult> {
  const config = getDarajaConfig();
  if (!config || checkoutRequestId.startsWith("SIM-")) {
    return {
      status: "completed",
      resultCode: "0",
      resultDesc: "Simulated payment completed",
      checkoutRequestId,
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12000);

  try {
    const baseUrl = getBaseUrl(config.environment);
    const runQuery = async (forceRefresh = false) => {
      const token = await getAccessToken(config, forceRefresh);
      const timestamp = getTimestamp();
      const password = Buffer.from(
        `${config.shortcode}${config.passkey}${timestamp}`,
      ).toString("base64");

      return fetch(`${baseUrl}/mpesa/stkpushquery/v1/query`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          BusinessShortCode: config.shortcode,
          Password: password,
          Timestamp: timestamp,
          CheckoutRequestID: checkoutRequestId,
        }),
        signal: controller.signal,
        cache: "no-store",
      });
    };

    let res = await runQuery(false);
    if (res.status === 401) {
      // Cached token may have been revoked early — refresh once and retry
      cachedOAuthToken = null;
      res = await runQuery(true);
    }

    const data = (await res.json().catch(() => ({}))) as {
      ResponseCode?: string;
      ResultCode?: string | number;
      ResultDesc?: string;
      errorCode?: string;
      errorMessage?: string;
    };

    // Rate-limit / spike arrest or still-processing response from Daraja
    if (
      res.status === 429 ||
      data.errorCode === "500.001.1001" ||
      data.errorMessage?.toLowerCase().includes("being processed") ||
      data.errorMessage?.toLowerCase().includes("spike arrest")
    ) {
      return {
        status: "pending",
        resultDesc: "Waiting for M-Pesa PIN confirmation on your phone…",
        checkoutRequestId,
      };
    }

    if (data.ResultCode !== undefined && data.ResultCode !== null) {
      const code = String(data.ResultCode);
      if (code === "0") {
        return {
          status: "completed",
          resultCode: code,
          resultDesc: data.ResultDesc || "The service request is processed successfully.",
          checkoutRequestId,
        };
      }
      if (code === "4999") {
        return {
          status: "pending",
          resultCode: code,
          resultDesc: "Transaction is still under processing.",
          checkoutRequestId,
        };
      }

      // Friendly messages for common M-Pesa failure codes
      const friendlyReasons: Record<string, string> = {
        "1032": "M-Pesa request was cancelled on your phone.",
        "1037": "M-Pesa prompt timed out before PIN was entered.",
        "1": "Insufficient M-Pesa balance to complete this payment.",
        "2001": "Incorrect M-Pesa PIN entered.",
        "1019": "Transaction expired. Please try sending the STK push again.",
      };

      return {
        status: "failed",
        resultCode: code,
        resultDesc:
          friendlyReasons[code] ||
          data.ResultDesc ||
          "M-Pesa payment was not completed.",
        checkoutRequestId,
      };
    }

    return {
      status: "pending",
      resultDesc: data.errorMessage || "Checking M-Pesa confirmation status…",
      checkoutRequestId,
    };
  } catch (err) {
    console.warn("[Daraja Query] Temporary query error:", (err as Error)?.message);
    return {
      status: "pending",
      resultDesc: "Waiting for M-Pesa confirmation…",
      checkoutRequestId,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}
