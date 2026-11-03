import { createServerFn } from "@tanstack/react-start";
import type { User } from "@supabase/supabase-js";

const STORE_ORIGIN = "https://smartzone.pk";
const FROM_EMAIL = "info@smartzone.pk";
const FROM_NAME = "SmartZone";

export type SendRecoveryResult =
  | { ok: true }
  | { ok: false; error: string; delivered?: boolean };

export type SendSignupResult =
  | { ok: true; alreadyVerified?: boolean; oauth?: boolean }
  | { ok: false; error: string };

function isRecoverRateLimited(message: string): boolean {
  const m = (message || "").toLowerCase();
  return (
    m.includes("only request this after") ||
    m.includes("for security purposes") ||
    m.includes("rate limit") ||
    m.includes("over_email_send_rate_limit") ||
    m.includes("over_request_rate_limit")
  );
}

function isUnknownUser(message: string): boolean {
  const m = (message || "").toLowerCase();
  return m.includes("user not found") || m.includes("unable to find") || m.includes("user_not_found");
}

function isOauthMailbox(user: User): boolean {
  const provider = String(user.app_metadata?.provider || "email").toLowerCase();
  if (provider && provider !== "email") return true;
  const providers = user.app_metadata?.providers;
  if (Array.isArray(providers) && providers.some((item) => String(item).toLowerCase() !== "email")) {
    return true;
  }
  return (user.identities ?? []).some((row) => row.provider && row.provider !== "email");
}

function isFreshAccount(user: User, hours = 6): boolean {
  const created = Date.parse(user.created_at || "");
  if (!Number.isFinite(created)) return true;
  return Date.now() - created < hours * 60 * 60 * 1000;
}

type WorkerEnv = {
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  RESEND_API_KEY?: string;
  MAIL_FROM?: string;
};

async function getWorkerEnv(): Promise<WorkerEnv> {
  let envObj: Record<string, any> = {};
  try {
    const { env } = await import("cloudflare:workers");
    envObj = (env as Record<string, any>) || {};
  } catch {
    /* node / dev */
  }

  const SUPABASE_URL = envObj.SUPABASE_URL || process.env.SUPABASE_URL || "https://sperknmkbyrbmebipnfq.supabase.co";
  const SUPABASE_SERVICE_ROLE_KEY = envObj.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  const RESEND_API_KEY = envObj.RESEND_API_KEY || process.env.RESEND_API_KEY || "";
  const MAIL_FROM = envObj.MAIL_FROM || process.env.MAIL_FROM || FROM_EMAIL;

  if (SUPABASE_SERVICE_ROLE_KEY && !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    process.env.SUPABASE_SERVICE_ROLE_KEY = SUPABASE_SERVICE_ROLE_KEY;
  }
  if (SUPABASE_URL && !process.env.SUPABASE_URL) {
    process.env.SUPABASE_URL = SUPABASE_URL;
  }
  if (RESEND_API_KEY && !process.env.RESEND_API_KEY) {
    process.env.RESEND_API_KEY = RESEND_API_KEY;
  }

  return { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, RESEND_API_KEY, MAIL_FROM };
}

async function findAuthUserByEmail(email: string, userId?: string): Promise<User | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  if (userId) {
    const { data } = await supabaseAdmin.auth.admin.getUserById(userId);
    if (data.user?.email?.trim().toLowerCase() === email) return data.user;
  }

  for (let page = 1; page <= 8; page += 1) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) break;
    const found = (data.users || []).find((row) => row.email?.trim().toLowerCase() === email);
    if (found) return found;
    if ((data.users || []).length < 200) break;
  }
  return null;
}

function renderAuthEmailHtml(input: {
  otp: string;
  actionLink: string;
  type: "signup" | "recovery";
}): string {
  const isSignup = input.type === "signup";
  const title = isSignup ? "Verify Your SmartZone Email" : "Reset Your SmartZone Password";
  const subtext = isSignup
    ? "Welcome to SmartZone! Please use this 6-digit verification code to activate your account and begin shopping or selling."
    : "We received a request to reset your SmartZone account password. Enter this 6-digit code or click below to set a new password.";
  const buttonText = isSignup ? "Confirm Email Address" : "Set New Password";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #f1f5f9; padding: 32px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 520px; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 16px rgba(0,0,0,0.06); border: 1px solid #e2e8f0;">
          <tr>
            <td style="background-color: #0B192C; padding: 26px 24px; text-align: center;">
              <div style="font-size: 26px; font-weight: 800; color: #ffffff; letter-spacing: -0.5px;">
                Smart<span style="color: #FF7A00;">Zone</span>
              </div>
              <div style="margin-top: 4px; font-size: 11px; font-weight: 600; color: #94a3b8; text-transform: uppercase; letter-spacing: 1px;">
                Pakistan's IoT & Electronics Marketplace
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding: 32px 26px;">
              <h1 style="margin: 0 0 10px; color: #0B192C; font-size: 20px; font-weight: 700; text-align: center;">
                ${title}
              </h1>
              <p style="margin: 0 0 24px; color: #475569; font-size: 14px; line-height: 1.6; text-align: center;">
                ${subtext}
              </p>

              <!-- OTP Code Display -->
              <div style="background-color: #f8fafc; border: 2px dashed #0052B4; border-radius: 12px; padding: 20px 16px; text-align: center; margin: 24px 0;">
                <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; color: #64748b; letter-spacing: 1.5px; margin-bottom: 8px;">
                  Your 6-Digit Code
                </div>
                <div style="font-size: 40px; font-weight: 800; letter-spacing: 12px; color: #0B192C; font-family: 'Courier New', Courier, monospace; padding-left: 12px;">
                  ${input.otp}
                </div>
                <div style="font-size: 12px; color: #94a3b8; margin-top: 8px;">
                  Valid for 1 hour &bull; Do not share with anyone
                </div>
              </div>

              <!-- Action Button -->
              <div style="text-align: center; margin: 26px 0 20px;">
                <a href="${input.actionLink}" style="display: inline-block; background-color: #FF7A00; color: #ffffff; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-weight: 700; font-size: 15px;">
                  ${buttonText}
                </a>
              </div>
              <p style="text-align: center; font-size: 12px; color: #64748b; margin: 0 0 20px;">
                Enter the 6-digit code on the website, or click the button above to confirm instantly.
              </p>

              <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0 18px;">
              <p style="margin: 0; color: #94a3b8; font-size: 12px; line-height: 1.5; text-align: center;">
                If you did not make this request, you can safely ignore this email.<br>
                Official Website: <a href="https://smartzone.pk" style="color: #0052B4; text-decoration: none; font-weight: 600;">smartzone.pk</a>
              </p>
            </td>
          </tr>
          <tr>
            <td style="background-color: #f8fafc; padding: 14px 20px; text-align: center; border-top: 1px solid #e2e8f0;">
              <p style="margin: 0; color: #94a3b8; font-size: 11px;">
                &copy; ${new Date().getFullYear()} SmartZone Pakistan &bull; Blue Area, Islamabad
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

async function sendDirectResendEmail(input: {
  apiKey: string;
  from: string;
  toEmail: string;
  subject: string;
  html: string;
  text: string;
}): Promise<boolean> {
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${input.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: `${FROM_NAME} <${input.from}>`,
        to: [input.toEmail],
        subject: input.subject,
        html: input.html,
        text: input.text,
        reply_to: input.from,
      }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.warn("[AuthMail] Resend error:", res.status, errText);
      return false;
    }
    return true;
  } catch (err) {
    console.warn("[AuthMail] Resend fetch failed:", err);
    return false;
  }
}

/**
 * Password reset mail with 6-digit OTP code and direct reset link.
 */
export const sendSmartZoneRecoveryEmail = createServerFn({ method: "POST" })
  .validator((d: { email: string }) => d)
  .handler(async ({ data }): Promise<SendRecoveryResult> => {
    const email = data.email.trim().toLowerCase();
    if (!email.includes("@")) return { ok: false, error: "Enter a valid email address" };

    const env = await getWorkerEnv();

    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

      let otp = "";
      let actionLink = "";
      let tokenHash = "";

      try {
        const { data: linkData, error: linkErr } = await supabaseAdmin.auth.admin.generateLink({
          type: "recovery",
          email,
          options: {
            redirectTo: `${STORE_ORIGIN}/auth/reset-password`,
          },
        });
        if (linkData?.properties?.email_otp) {
          otp = linkData.properties.email_otp;
          actionLink = linkData.properties.action_link;
          tokenHash = linkData.properties.hashed_token;
        } else if (linkErr) {
          console.warn("[AuthMail] generateLink recovery error:", linkErr.message);
        }
      } catch (err) {
        console.warn("[AuthMail] generateLink recovery exception:", err);
      }

      if (otp) {
        const finalLink = actionLink || `${STORE_ORIGIN}/auth/reset-password?token_hash=${tokenHash}&type=recovery`;
        const emailHtml = renderAuthEmailHtml({
          otp,
          actionLink: finalLink,
          type: "recovery",
        });

        if (env.RESEND_API_KEY) {
          const sent = await sendDirectResendEmail({
            apiKey: env.RESEND_API_KEY,
            from: env.MAIL_FROM || FROM_EMAIL,
            toEmail: email,
            subject: `${otp} is your SmartZone password reset code`,
            html: emailHtml,
            text: `Reset your SmartZone password.\n\nYour 6-digit code is: ${otp}\n\nOr click here to reset: ${finalLink}\n\nThis code expires in 1 hour.`,
          });
          if (sent) return { ok: true };
        }

        try {
          const { sendCustomerHtmlEmail } = await import("@/lib/send-admin-email");
          await sendCustomerHtmlEmail({
            toEmail: email,
            subject: `${otp} is your SmartZone password reset code`,
            html: emailHtml,
            text: `Your SmartZone password reset code is: ${otp}\n\nLink: ${finalLink}`,
          });
          return { ok: true };
        } catch (e) {
          console.warn("[AuthMail] sendCustomerHtmlEmail recovery fallback failed:", e);
        }
      }

      // Built-in fallback
      const { error } = await supabaseAdmin.auth.resetPasswordForEmail(email, {
        redirectTo: `${STORE_ORIGIN}/auth/reset-password`,
      });
      if (!error) return { ok: true };
      if (isUnknownUser(error.message)) return { ok: true };
      if (isRecoverRateLimited(error.message)) return { ok: false, error: error.message };
      return { ok: false, error: error.message };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not send the reset email";
      if (isUnknownUser(message)) return { ok: true };
      return { ok: false, error: message };
    }
  });

/**
 * Signup confirmation mail with 6-digit OTP code and direct confirmation link.
 */
export const sendSmartZoneSignupEmail = createServerFn({ method: "POST" })
  .validator((d: { email: string; userId?: string; password?: string }) => d)
  .handler(async ({ data }): Promise<SendSignupResult> => {
    const email = data.email.trim().toLowerCase();
    if (!email.includes("@")) return { ok: false, error: "Enter a valid email address" };

    const env = await getWorkerEnv();

    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const user = await findAuthUserByEmail(email, data.userId);

      if (user) {
        if (isOauthMailbox(user)) return { ok: true, oauth: true };

        const confirmed = Boolean(user.email_confirmed_at);
        const mailed = Boolean(user.confirmation_sent_at);
        if (confirmed && mailed) return { ok: true, alreadyVerified: true };
        if (confirmed && !mailed && !isFreshAccount(user)) return { ok: true, alreadyVerified: true };

        if (confirmed && !mailed) {
          await supabaseAdmin.auth.admin.updateUserById(user.id, {
            email_confirm: false,
          });
        }
      }

      let otp = "";
      let actionLink = "";
      let tokenHash = "";

      try {
        const { data: linkData, error: linkErr } = await supabaseAdmin.auth.admin.generateLink({
          type: "signup",
          email,
          password: data.password || "SmartZoneAuth2026!",
          options: {
            redirectTo: `${STORE_ORIGIN}/auth/callback`,
          },
        } as any);

        if (linkData?.properties?.email_otp) {
          otp = linkData.properties.email_otp;
          actionLink = linkData.properties.action_link;
          tokenHash = linkData.properties.hashed_token;
        } else if (linkErr) {
          console.warn("[AuthMail] generateLink signup error:", linkErr.message);
          const msg = linkErr.message.toLowerCase();
          if (msg.includes("already") && (msg.includes("confirm") || msg.includes("registered"))) {
            if (user?.email_confirmed_at) return { ok: true, alreadyVerified: true };
          }
        }
      } catch (err) {
        console.warn("[AuthMail] generateLink signup exception:", err);
      }

      if (!otp) {
        try {
          const { data: magicData, error: magicErr } = await supabaseAdmin.auth.admin.generateLink({
            type: "magiclink",
            email,
            options: {
              redirectTo: `${STORE_ORIGIN}/auth/callback`,
            },
          });
          if (magicData?.properties?.email_otp) {
            otp = magicData.properties.email_otp;
            actionLink = magicData.properties.action_link;
            tokenHash = magicData.properties.hashed_token;
          } else if (magicErr) {
            console.warn("[AuthMail] generateLink magiclink error:", magicErr.message);
          }
        } catch (err) {
          console.warn("[AuthMail] generateLink magiclink exception:", err);
        }
      }

      if (otp) {
        const finalLink = actionLink || `${STORE_ORIGIN}/auth/callback?token_hash=${tokenHash}&type=signup`;
        const emailHtml = renderAuthEmailHtml({
          otp,
          actionLink: finalLink,
          type: "signup",
        });

        if (env.RESEND_API_KEY) {
          const sent = await sendDirectResendEmail({
            apiKey: env.RESEND_API_KEY,
            from: env.MAIL_FROM || FROM_EMAIL,
            toEmail: email,
            subject: `${otp} is your SmartZone verification code`,
            html: emailHtml,
            text: `Welcome to SmartZone!\n\nYour 6-digit verification code is: ${otp}\n\nOr click here to verify: ${finalLink}\n\nThis code expires in 1 hour.`,
          });
          if (sent) return { ok: true };
        }

        try {
          const { sendCustomerHtmlEmail } = await import("@/lib/send-admin-email");
          await sendCustomerHtmlEmail({
            toEmail: email,
            subject: `${otp} is your SmartZone verification code`,
            html: emailHtml,
            text: `Your SmartZone verification code is: ${otp}\n\nLink: ${finalLink}`,
          });
          return { ok: true };
        } catch (e) {
          console.warn("[AuthMail] sendCustomerHtmlEmail fallback failed:", e);
        }
      }

      // Fallback
      const { error } = await supabaseAdmin.auth.resend({
        type: "signup",
        email,
        options: { emailRedirectTo: `${STORE_ORIGIN}/auth/callback` },
      });
      if (!error) return { ok: true };
      if (isUnknownUser(error.message)) return { ok: true };
      if (isRecoverRateLimited(error.message)) return { ok: false, error: error.message };
      const m = error.message.toLowerCase();
      if (m.includes("already") && m.includes("confirm")) return { ok: true, alreadyVerified: true };
      return { ok: false, error: error.message };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not send the verification email";
      if (isUnknownUser(message)) return { ok: true };
      return { ok: false, error: message };
    }
  });
