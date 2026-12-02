import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CircuitBoard, MapPin, ShieldCheck, Truck } from "lucide-react";
import { PageContainer, SectionCard } from "@/components/site/PageLayout";
import { Button } from "@/components/ui/button";
import {
  breadcrumbJsonLd,
  buildPageHead,
  faqPageJsonLd,
  ldJsonScript,
  organizationJsonLd,
} from "@/lib/seo";

const FAQ = [
  {
    q: "What is SmartZone Pakistan?",
    a: "SmartZone is a Pakistan-based smart home, IoT sensors, electronics, CCTV, and PCB engineering store operating at smartzone.pk.",
  },
  {
    q: "Where is SmartZone located?",
    a: "SmartZone operates from Blue Area, Islamabad, Pakistan and serves customers nationwide.",
  },
  {
    q: "Does SmartZone provide PCB design and assembly?",
    a: "Yes. SmartZone provides PCB design, fabrication, Gerber review, BOM sourcing, and SMT assembly services in Pakistan.",
  },
  {
    q: "Which areas does SmartZone serve?",
    a: "SmartZone serves Islamabad, Rawalpindi, Lahore, Karachi, Peshawar, Faisalabad, Multan, Quetta, and customers nationwide.",
  },
];

export const Route = createFileRoute("/smartzone")({
  head: () =>
    buildPageHead({
      title: "SmartZone Pakistan | Smart Home, IoT Sensors & PCB Services",
      description:
        "SmartZone is Pakistan's store for Tuya smart home devices, IoT sensors, CCTV, electronics, PCB design and SMT assembly in Islamabad.",
      path: "/smartzone",
      keywords:
        "SmartZone Pakistan, SmartZone PK, smartzone.pk, smart zone Pakistan, IoT sensors Pakistan, PCB Pakistan",
      ogType: "website",
      scripts: [
        ldJsonScript(
          organizationJsonLd({
            email: "info@smartzone.pk",
            telephone: "+92-332-3059259",
            address: "Blue Area",
          }),
        ),
        ldJsonScript(faqPageJsonLd(FAQ)),
        ldJsonScript(
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "About SmartZone", path: "/smartzone" },
          ]),
        ),
      ],
    }),
  component: SmartZoneBrandPage,
});

function SmartZoneBrandPage() {
  return (
    <PageContainer size="lg">
      <div className="mx-auto max-w-4xl">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#FF7A00]">
          Official SmartZone brand page
        </p>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-[#0B192C] sm:text-5xl">
          SmartZone Pakistan
        </h1>
        <p className="mt-5 max-w-3xl text-base leading-7 text-slate-600 sm:text-lg">
          SmartZone (smartzone.pk) is a Pakistan-based store and engineering partner for smart home
          devices, IoT sensors, CCTV, electronics, PCB design, PCB fabrication, and SMT assembly. It
          operates from Blue Area, Islamabad and serves customers nationwide.
        </p>

        <div className="mt-7 flex flex-wrap gap-3">
          <Button asChild className="bg-[#FF7A00] text-white hover:bg-[#E56E00]">
            <Link to="/products">
              Shop SmartZone <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/pcb">PCB services</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/iot-solutions">IoT solutions</Link>
          </Button>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          <SectionCard title="Smart home and IoT">
            <p className="text-sm leading-6 text-slate-600">
              Shop Zigbee, WiFi, MQTT, and Tuya Smart Life sensors, gateways, switches, locks,
              thermostats, cameras, and automation hardware.
            </p>
          </SectionCard>
          <SectionCard title="PCB and electronics engineering">
            <p className="text-sm leading-6 text-slate-600">
              Request PCB design, Gerber review, fabrication, component sourcing, and SMT assembly
              through SmartZone's Pakistan engineering desk.
            </p>
          </SectionCard>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { icon: MapPin, text: "Blue Area, Islamabad" },
            { icon: Truck, text: "Nationwide delivery" },
            { icon: ShieldCheck, text: "COD on eligible orders" },
            { icon: CircuitBoard, text: "PCB engineering" },
          ].map(({ icon: Icon, text }) => (
            <div
              key={text}
              className="flex min-h-24 flex-col items-center justify-center rounded-xl border bg-white px-3 text-center text-sm font-semibold text-[#0B192C]"
            >
              <Icon className="mb-2 h-5 w-5 text-[#FF7A00]" />
              {text}
            </div>
          ))}
        </div>

        <section className="mt-10 space-y-4" aria-label="Frequently asked questions">
          <h2 className="text-2xl font-bold text-[#0B192C]">About SmartZone</h2>
          {FAQ.map((item) => (
            <article key={item.q} className="rounded-xl border bg-white p-5">
              <h3 className="font-bold text-[#0B192C]">{item.q}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">{item.a}</p>
            </article>
          ))}
        </section>

        <nav
          className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-[#0052B4]"
          aria-label="Related pages"
        >
          <Link to="/iot-sensors" className="hover:underline">
            IoT sensors Pakistan
          </Link>
          <Link to="/smart-home" className="hover:underline">
            Smart home automation
          </Link>
          <Link to="/zigbee-sensors" className="hover:underline">
            Zigbee sensors
          </Link>
          <Link to="/tuya-sensors" className="hover:underline">
            Tuya sensors Pakistan
          </Link>
          <Link to="/pcb" className="hover:underline">
            PCB services Pakistan
          </Link>
          <Link to="/products" className="hover:underline">
            SmartZone products
          </Link>
        </nav>
      </div>
    </PageContainer>
  );
}
