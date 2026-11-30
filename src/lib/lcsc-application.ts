export const LCSC_SUPPORT_EMAIL = "support@lcsc.com";
export const LCSC_AGENT_URL = "https://www.lcsc.com/agent/";
export const LCSC_AGENT_APPLY_URL = "https://www.lcsc.com/agent/apply";
/** LCSC Customer ID after online API application (smartzone account). */
export const LCSC_CUSTOMER_ID = "14153870A";
export const LCSC_APPLICATION_STATUS = "under_review" as const;

export function buildLcscApiApplicationEmail(): { subject: string; body: string } {
  const subject = "API Access Application — SmartZone PCB / PCBA Quote Platform (Pakistan)";
  const body = `Dear LCSC API Team,

We request free API access for our online PCB manufacturing and PCBA quotation platform.

LCSC Customer ID: ${LCSC_CUSTOMER_ID}
Application status: submitted via LCSC Agent portal (awaiting approval)

Company: SmartZone
Website: https://smartzone.pk
PCB quote portal: https://smartzone.pk/quote
Contact email: info@smartzone.pk
Contact phone: +92 332 3059259
Address: Islamabad, Pakistan
Company classification: Dealer/Retailer

Business type: Electronics distribution, PCB fabrication quotes, SMT/PCBA assembly services, IoT hardware.

Planned API use:
1) SearchKeywords / MPN product search (BOM component matching)
2) ProductDetails — LCSC C-number, stock, quantity price breaks (USD)
3) We do NOT need automated ordering in phase 1 — quotation and procurement planning only

Modules requested: Product, SearchKeywords, ProductDetails, CategoryItemList, Manufacturers, Categories.

Estimated volume: ~USD 10k (2026), ~USD 35k (2027) in components for customer PCBA projects.

Backend: Cloudflare Workers (dynamic egress). We can update IP whitelist on request.

We follow LCSC Open API authentication (key, nonce, timestamp, SHA1 signature).

Thank you,
SmartZone Engineering
info@smartzone.pk
https://smartzone.pk`;
  return { subject, body };
}

export function buildLcscFollowUpEmail(): { subject: string; body: string } {
  const subject = `API application follow-up — Customer ID ${LCSC_CUSTOMER_ID} — SmartZone`;
  const body = `Hello LCSC API Team,

We submitted our API application via the Agent portal (Customer ID: ${LCSC_CUSTOMER_ID}, smartzone account).

Company: SmartZone (Pakistan)
Website: https://smartzone.pk
Use case: PCB/PCBA quote tool — customers upload BOM at https://smartzone.pk/quote; we need live MPN search, ProductDetails, stock, and tier USD pricing for quotations.

Contact: Muhammad Huzaifa, info@smartzone.pk, +92 332 3059259

Our API backend runs on Cloudflare Workers. Please advise required static egress IPs for whitelisting, or confirm when our application is approved and API Key/Secret will be issued.

Thank you,
SmartZone`;
  return { subject, body };
}