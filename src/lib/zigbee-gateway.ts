/**
 * Zigbee devices only work through a Zigbee gateway (hub). On a Zigbee product page we suggest
 * gateways so customers do not order a sensor they cannot use.
 */
const GATEWAY_WORDS = /\b(gateway|hub|dongle|coordinator|bridge|repeater)\b/i;

export function needsZigbeeGateway(p: {
  title?: string | null;
  category?: string | null;
}): boolean {
  const title = String(p.title ?? "");
  return /zigbee/i.test(title) && p.category !== "Gateways" && !GATEWAY_WORDS.test(title);
}

/** Gateways that speak Zigbee first (multi-mode / Zigbee in the name), then the rest. */
export function pickZigbeeGateways<T extends { title: string; id: string }>(
  gateways: T[],
  limit = 4,
): T[] {
  const zigbee = gateways.filter((g) => /zigbee|multi.?mode|thread/i.test(g.title));
  const usbOnly = (g: T) => /\b(usb|dongle|coordinator|repeater|extender)\b/i.test(g.title);
  // Ready-to-use hubs before USB sticks (those need Home Assistant / a PC).
  const ordered = [...zigbee.filter((g) => !usbOnly(g)), ...zigbee.filter(usbOnly)];
  return ordered.slice(0, limit);
}
