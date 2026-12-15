/**
 * Unified SMTP Email Mailer powered by Nodemailer.
 *
 * Works completely free with Gmail / Google Workspace (using a Google App Password),
 * Brevo SMTP (300 free emails/day), Zoho Mail, or any standard SMTP server.
 *
 * Powers:
 * - Order payment receipt emails + PDF attachments (`lib/receipt.ts`)
 * - Admin newsletter campaigns (`app/api/admin/newsletter/send/route.ts`)
 * - Invited admin welcome emails (`app/api/admin/team/route.ts`)
 */
import dns from "node:dns";
import nodemailer, { type Transporter } from "nodemailer";
import type SMTPPool from "nodemailer/lib/smtp-pool";

// Prefer IPv4 to avoid 10s+ IPv6 connect timeouts on networks with broken IPv6 routing.
dns.setDefaultResultOrder("ipv4first");

export interface MailAttachment {
  filename: string;
  content: Buffer | Uint8Array | string;
  encoding?: "base64";
  contentType?: string;
}

export interface SendMailInput {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  from?: string;
  replyTo?: string;
  attachments?: MailAttachment[];
}

export interface MailDispatchResult {
  sent: boolean;
  skipped?: boolean;
  id?: string;
  error?: string;
}

interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  defaultFrom: string;
  cacheKey: string;
}

function readSmtpConfig(): SmtpConfig | null {
  const user = process.env.SMTP_USER?.trim();
  const rawPass = process.env.SMTP_PASS?.trim();
  if (!user || !rawPass) return null;

  const host = (process.env.SMTP_HOST?.trim() || "smtp.gmail.com").toLowerCase();
  const port = Number(process.env.SMTP_PORT?.trim() || "587");
  const validPort = Number.isFinite(port) && port > 0 ? port : 587;
  const secure =
    process.env.SMTP_SECURE !== undefined && process.env.SMTP_SECURE !== ""
      ? process.env.SMTP_SECURE === "true"
      : validPort === 465;

  // Google displays 16-char App Passwords with spaces ("abcd efgh ijkl mnop"); strip them safely.
  const pass = host.includes("gmail.com")
    ? rawPass.replace(/\s+/g, "")
    : rawPass;

  const defaultFrom =
    process.env.EMAIL_FROM?.trim() || `SmartMushroom <${user}>`;

  return {
    host,
    port: validPort,
    secure,
    user,
    pass,
    defaultFrom,
    cacheKey: `${host}:${validPort}:${secure}:${user}:${pass.length}`,
  };
}

export function isSmtpConfigured(): boolean {
  return readSmtpConfig() !== null;
}

let cachedTransporter: { key: string; transport: Transporter } | null = null;

function getTransporter(config: SmtpConfig): Transporter {
  if (cachedTransporter && cachedTransporter.key === config.cacheKey) {
    return cachedTransporter.transport;
  }

  const options: SMTPPool.Options & { family?: number } = {
    host: config.host,
    port: config.port,
    secure: config.secure,
    requireTLS: !config.secure,
    family: 4,
    pool: true,
    maxConnections: 5,
    connectionTimeout: 20_000,
    greetingTimeout: 20_000,
    socketTimeout: 30_000,
    auth: {
      user: config.user,
      pass: config.pass,
    },
  };

  const transport = nodemailer.createTransport(options);

  cachedTransporter = { key: config.cacheKey, transport };
  return transport;
}

export async function sendMail(input: SendMailInput): Promise<MailDispatchResult> {
  const config = readSmtpConfig();
  if (!config) {
    return { sent: false, skipped: true };
  }

  try {
    const transport = getTransporter(config);
    const info = await transport.sendMail({
      from: input.from?.trim() || config.defaultFrom,
      to: input.to,
      replyTo: input.replyTo?.trim() || undefined,
      subject: input.subject,
      html: input.html,
      text: input.text,
      attachments: input.attachments?.map((att) => ({
        filename: att.filename,
        content:
          att.content instanceof Uint8Array && !(att.content instanceof Buffer)
            ? Buffer.from(att.content)
            : att.content,
        encoding: att.encoding,
        contentType: att.contentType,
      })),
    });

    return {
      sent: true,
      id: info.messageId,
    };
  } catch (err) {
    return {
      sent: false,
      error: err instanceof Error ? err.message : "Failed to send email via SMTP",
    };
  }
}
