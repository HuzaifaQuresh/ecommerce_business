/**
 * Customer-facing copy for products imported from the TYSH / Tuya catalogue.
 * The import wrote supplier-style text ("… from the official TYSH / Tuya 2026
 * catalogue. … Factory FOB converted at 280 PKR/USD."). Edited descriptions
 * that don't follow that template are returned unchanged.
 */

const CATALOG_RE =
  /^(.+?) from the official TYSH \/ Tuya 2026 catalogue\.\s*(.*?)\s*Works with Tuya Smart and Smart Life\.(?:\s*Factory FOB converted at \d+ PKR\/USD\.)?\s*$/i;

const BENEFIT: Record<string, string> = {
  Gateways:
    "Connects your Zigbee and Bluetooth Tuya devices to WiFi, so you can control them from anywhere and run home automations.",
  "Smart Circuit Breakers":
    "Switch circuits on and off remotely, set timers and keep an eye on power use from your phone.",
  "Smart Control Panels":
    "A wall touch screen to control lights, curtains, scenes and other Tuya devices in one place.",
  "Smart Curtain Systems":
    "Open and close curtains or blinds from your phone, with schedules and scenes.",
  "Smart Door Locks":
    "Unlock without keys and manage access for family and guests from the Tuya Smart app.",
  "Smart Home Automation":
    "Turn the water supply on or off from your phone and automate it with other Tuya devices.",
  "Smart Security Cameras":
    "Watch live video and get motion alerts on your phone, wherever you are.",
  "Smart Sockets & Plugs":
    "Control plugged-in appliances from your phone, set schedules and switch them off remotely.",
  "Smart Switches":
    "Control your lights from the wall or your phone, with timers and scenes.",
  "Smart Thermostats":
    "Set and schedule the temperature from your phone to keep rooms comfortable and save energy.",
  "Smart Video Doorbells":
    "See and talk to visitors from your phone, even when you are away.",
  "Tuya Smart Sensors":
    "Get instant alerts on your phone and trigger automations with other Tuya devices.",
};

const DELIVERY = "Delivered across Pakistan by SmartZone, with cash on delivery.";

function cleanType(raw: string): string {
  return raw.replace(/^TUYA\b/, "Tuya").replace(/\s+/g, " ").trim();
}

export function customerProductDescription(
  description: string | null | undefined,
  category?: string | null,
): string {
  const text = String(description ?? "").trim();
  const m = text.match(CATALOG_RE);
  if (!m) return text.replace(/\s*Factory FOB converted at \d+ PKR\/USD\./gi, "").trim();

  const type = cleanType(m[1]);
  const highlights = m[2].replace(/\.\s*$/, "").trim();
  const features = highlights ? ` Key features: ${highlights}.` : "";

  if (category === "Mounting Hardware" || /lock stand/i.test(type)) {
    return `${type} for TYSH smart locks.${features} ${DELIVERY}`;
  }
  const benefit = (category && BENEFIT[category]) || "Smart home device for the Tuya ecosystem.";
  return `${type}. ${benefit}${features} Works with the Tuya Smart and Smart Life apps. ${DELIVERY}`;
}
