/** Post-checkout payment copy for non-COD methods */
export const PAYMENT_INSTRUCTIONS: Record<string, string> = {
  bank: "Transfer to SmartZone — HBL IBAN PK00 HABB 0000 0000 1234 5678. Email transfer proof with order ID to info@smartzone.pk.",
  card: "You will receive a secure payment link by email within 15 minutes. Card payments are processed via our PCI-compliant partner.",
  cod: "Please keep exact change ready. Our courier will call before delivery.",
};

export function paymentInstruction(method: string, phone: string): string | undefined {
  if (method === "easypaisa") {
    const to = phone.trim() ? `EasyPaisa ${phone.trim()}` : "EasyPaisa";
    return `Send the exact order total to SmartZone ${to}. Use your order ID as the transaction reference and email a screenshot to info@smartzone.pk.`;
  }
  if (method === "jazzcash") {
    const to = phone.trim() ? `JazzCash to ${phone.trim()} (SmartZone)` : "JazzCash (SmartZone)";
    return `${to}. Include order ID in comments. Orders ship after payment verification (usually within 2 hours).`;
  }
  return PAYMENT_INSTRUCTIONS[method];
}
