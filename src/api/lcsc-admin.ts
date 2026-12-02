import { createServerFn } from "@tanstack/react-start";
import {
  buildLcscApiApplicationEmail,
  buildLcscFollowUpEmail,
  LCSC_AGENT_APPLY_URL,
  LCSC_AGENT_URL,
  LCSC_APPLICATION_STATUS,
  LCSC_CUSTOMER_ID,
  LCSC_SUPPORT_EMAIL,
} from "@/lib/lcsc-application";

export const getLcscIntegrationStatus = createServerFn({ method: "GET" }).handler(async () => {
    const { requireStaff } = await import("@/lib/server-auth");
    await requireStaff();
  const { getLcscApiStatus } = await import("@/lib/lcsc-api");
  const { getOutboundMailHealth } = await import("@/lib/send-admin-email");
  const [lcsc, mail] = await Promise.all([getLcscApiStatus(), getOutboundMailHealth()]);
  const application = buildLcscApiApplicationEmail();
  const followUp = buildLcscFollowUpEmail();
  return {
    lcscConfigured: lcsc.configured,
    lcscHint: lcsc.hint,
    customerId: LCSC_CUSTOMER_ID,
    applicationStatus: LCSC_APPLICATION_STATUS,
    applyUrl: LCSC_AGENT_APPLY_URL,
    mailHint: mail.hint,
    canEmailLcsc: mail.resendConfigured || mail.cloudflareEmailBound,
    supportEmail: LCSC_SUPPORT_EMAIL,
    agentUrl: LCSC_AGENT_URL,
    applicationSubject: application.subject,
    applicationBody: application.body,
    followUpSubject: followUp.subject,
    followUpBody: followUp.body,
  };
});

/** Super Admin / Admin — email LCSC support@lcsc.com with API application. */
export const sendLcscApiApplicationEmail = createServerFn({ method: "POST" }).handler(async () => {
  const { requireCustomerEmailActor } = await import("@/lib/staff-email-actor");
  await requireCustomerEmailActor();

  const { subject, body } = buildLcscApiApplicationEmail();
  const { sendOutboundBusinessEmail } = await import("@/lib/send-admin-email");
  const sent = await sendOutboundBusinessEmail({
    toEmail: LCSC_SUPPORT_EMAIL,
    subject,
    body,
    replyTo: "info@smartzone.pk",
  });

  return {
    ok: true as const,
    delivered: sent.delivered,
    detail: sent.detail,
    composeUrl: sent.composeUrl,
    supportEmail: LCSC_SUPPORT_EMAIL,
    agentUrl: LCSC_AGENT_URL,
  };
});

/** Follow-up after Agent portal submission (Customer ID on file). */
export const sendLcscFollowUpEmail = createServerFn({ method: "POST" }).handler(async () => {
  const { requireCustomerEmailActor } = await import("@/lib/staff-email-actor");
  await requireCustomerEmailActor();

  const { subject, body } = buildLcscFollowUpEmail();
  const { sendOutboundBusinessEmail } = await import("@/lib/send-admin-email");
  const sent = await sendOutboundBusinessEmail({
    toEmail: LCSC_SUPPORT_EMAIL,
    subject,
    body,
    replyTo: "info@smartzone.pk",
  });

  return {
    ok: true as const,
    delivered: sent.delivered,
    detail: sent.detail,
    composeUrl: sent.composeUrl,
    supportEmail: LCSC_SUPPORT_EMAIL,
  };
});