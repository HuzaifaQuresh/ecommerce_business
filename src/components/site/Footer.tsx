import { getRouteApi, Link } from "@tanstack/react-router";
import { Mail, MapPin, Phone, Facebook, Instagram, Linkedin, Youtube, Twitter } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { SmartZoneLogo } from "@/components/site/SmartZoneLogo";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { toWhatsAppDigits } from "@/lib/whatsapp";
import { STORE_NAV } from "@/lib/categories";
import { OPEN_CONTACT_EVENT } from "@/lib/storefront-link";
import {
  contactEmailFromSettings,
  contactPhoneFromSettings,
  officeAddressFromSettings,
  officeMapsUrlFromSettings,
  socialLinksFromSettings,
  visibleSocials,
  type SocialNetwork,
} from "@/lib/storefront-contact";

const SERVICE_LINKS = [
  { to: "/pcb", label: "PCB design & assembly" },
  { to: "/iot-solutions", label: "IoT & CCTV installation" },
  { to: "/iot-solutions", hash: "quote", label: "Request a business quote" },
  { to: "/vendor/auth", label: "Sell on SmartZone" },
] as const;

const HELP_LINKS = [
  { to: "/account/orders", label: "Track my order" },
  { to: "/auth", label: "My account" },
  { to: "/cart", label: "Cart" },
] as const;

/** Landing pages kept for search engines, shown as a small line at the bottom. */
const POPULAR_SEARCHES = [
  { to: "/iot-sensors", label: "IoT sensors" },
  { to: "/zigbee-sensors", label: "Zigbee sensors" },
  { to: "/wifi-sensors", label: "WiFi sensors" },
  { to: "/mqtt-sensors", label: "MQTT sensors" },
  { to: "/tuya-sensors", label: "Tuya sensors" },
  { to: "/iot-devices", label: "IoT devices" },
  { to: "/smart-home", label: "Smart home Islamabad" },
  { to: "/automations", label: "Automations" },
] as const;

function FooterHeading({ children }: { children: string }) {
  return <h4 className="mb-4 text-sm font-bold text-white">{children}</h4>;
}

const linkCls = "block text-slate-400 transition-colors hover:text-white";

const SOCIAL_ICONS: Record<SocialNetwork, LucideIcon> = {
  facebook: Facebook,
  instagram: Instagram,
  linkedin: Linkedin,
  youtube: Youtube,
  twitter: Twitter,
};

const rootRoute = getRouteApi("__root__");

export function Footer() {
  const loaderSettings = rootRoute.useLoaderData();
  const { data: settings } = useSiteSettings();
  const siteSettings = settings ?? loaderSettings;
  const email = contactEmailFromSettings(siteSettings);
  const phone = contactPhoneFromSettings(siteSettings);
  const tel = phone ? `+${toWhatsAppDigits(phone)}` : "";
  const address = officeAddressFromSettings(siteSettings);
  const mapsUrl = officeMapsUrlFromSettings(siteSettings);
  const socials = visibleSocials(socialLinksFromSettings(siteSettings));

  return (
    <footer className="mt-12 sm:mt-20 bg-[#0B192C] text-slate-300 relative">
      {/* Brand Gradient Accent Bar matching the SmartZone Logo (Cyan -> Deep Blue -> Logo Arrow Orange) */}
      <div className="h-1 w-full bg-gradient-to-r from-[#00A3E0] via-[#0052B4] to-[#FF7A00]" />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-10 sm:pt-14 pb-8 grid gap-8 sm:gap-10 grid-cols-2 md:grid-cols-5">
        {/* Brand */}
        <div className="col-span-2 space-y-4">
          <div className="flex items-center gap-2">
            <SmartZoneLogo size="md" dark />
          </div>
          <p className="text-sm text-slate-300 max-w-lg leading-relaxed">
            Smart switches, door locks, sensors, gateways and security cameras, delivered across
            Pakistan with cash on delivery. We also design PCBs and install smart home systems
            {address ? ` — visit us at ${address}` : ""}.
          </p>

          {/* Contact */}
          <ul className="space-y-2.5 text-sm">
            {email ? (
            <li className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-[#FF7A00] shrink-0" />
              <a
                href={`mailto:${email}`}
                className="hover:text-[#00A3E0] transition-colors text-slate-300"
              >
                {email}
              </a>
            </li>
            ) : null}
            {phone ? (
            <li className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-[#FF7A00] shrink-0" />
              <a
                href={`tel:${tel}`}
                className="hover:text-[#00A3E0] transition-colors text-slate-300"
              >
                {phone}
              </a>
            </li>
            ) : null}
            {address ? (
            <li className="flex items-start gap-2">
              <MapPin className="h-4 w-4 text-[#FF7A00] shrink-0 mt-0.5" />
              {mapsUrl ? (
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#00A3E0] transition-colors text-slate-300"
                >
                  {address}
                </a>
              ) : (
                <span className="text-slate-300">{address}</span>
              )}
            </li>
            ) : null}
          </ul>

          {socials.length > 0 ? (
            <div className="flex gap-3 pt-1">
              {socials.map(({ id, href, label }) => {
                const Icon = SOCIAL_ICONS[id];
                return (
                  <a
                    key={id}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    className="grid h-9 w-9 place-items-center rounded-lg bg-[#0F2C59] hover:bg-[#FF7A00] hover:text-white transition-colors text-slate-300 border border-white/5"
                  >
                    <Icon className="h-4 w-4" />
                  </a>
                );
              })}
            </div>
          ) : null}
        </div>

        <div>
          <FooterHeading>Shop</FooterHeading>
          <ul className="space-y-2.5 text-sm">
            <li>
              <Link to="/products" search={{}} className={linkCls}>
                All products
              </Link>
            </li>
            {STORE_NAV.map((g) => (
              <li key={g.name}>
                <Link to="/products" search={{ category: g.name } as never} className={linkCls}>
                  {g.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <FooterHeading>Services</FooterHeading>
          <ul className="space-y-2.5 text-sm">
            {SERVICE_LINKS.map((l) => (
              <li key={l.label}>
                <Link to={l.to} hash={"hash" in l ? l.hash : undefined} className={linkCls}>
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <FooterHeading>Help</FooterHeading>
          <ul className="space-y-2.5 text-sm">
            {HELP_LINKS.map((l) => (
              <li key={l.label}>
                <Link to={l.to} className={linkCls}>
                  {l.label}
                </Link>
              </li>
            ))}
            <li>
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event(OPEN_CONTACT_EVENT))}
                className={linkCls}
              >
                Contact us
              </button>
            </li>
          </ul>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 pb-6 text-xs text-slate-500 sm:px-6">
        <span className="mr-2 font-semibold text-slate-400">Popular searches:</span>
        {POPULAR_SEARCHES.map((l, i) => (
          <span key={l.to}>
            {i > 0 ? <span className="mx-1.5 text-slate-600">·</span> : null}
            <Link to={l.to} className="hover:text-slate-300">
              {l.label}
            </Link>
          </span>
        ))}
      </div>

      {/* Bottom bar */}
      <div className="border-t border-white/10 pb-[calc(3.5rem+env(safe-area-inset-bottom,0px))] md:pb-0">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-4 flex flex-col sm:flex-row gap-2 sm:justify-between text-xs text-slate-400">
          <span>© {new Date().getFullYear()} SmartZone. All rights reserved.</span>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-slate-400">
            <span>Cash on delivery</span>
            <span>Nationwide delivery</span>
            <span>GST invoices</span>
            <a href="/llms.txt" className="hover:text-[#FF7A00] transition-colors">
              AI / LLM info
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
