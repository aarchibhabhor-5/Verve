import type { AppEnv } from "../config/env";
import { logger } from "../config/logger";

export interface TransactionalEmailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface EmailSendResult {
  delivered: boolean;
  mode: "resend" | "console";
  id?: string;
}

/** Sends email via Resend when RESEND_API_KEY is configured, or logs preview in local dev. */
export async function sendTransactionalEmail(
  input: TransactionalEmailInput,
  env: AppEnv
): Promise<EmailSendResult> {
  if (!env.RESEND_API_KEY) {
    logger.info(
      {
        emailPreview: {
          to: input.to,
          subject: input.subject,
          text: input.text
        }
      },
      "RESEND_API_KEY not configured — logged email payload to console"
    );
    return { delivered: true, mode: "console" };
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: "Verve Protocol <notifications@verve.in>",
        to: [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      logger.warn({ status: response.status, errorText }, "Resend email delivery failed");
      return { delivered: false, mode: "resend" };
    }

    const data = (await response.json()) as { id?: string };
    return { delivered: true, mode: "resend", id: data.id };
  } catch (err) {
    logger.error({ err }, "Unexpected error calling Resend API");
    return { delivered: false, mode: "resend" };
  }
}
