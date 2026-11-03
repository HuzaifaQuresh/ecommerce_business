import { parseJsonSetting } from "@/lib/checkout-totals";

export const PCB_PAGE_KEY = "pcb_page";

export type PcbCardAccent = "orange" | "blue" | "cyan" | "navy";

export type PcbServiceCard = {
  title: string;
  desc: string;
  image: string;
  tags: string[];
  accent: PcbCardAccent;
};

export type PcbFlowStep = {
  title: string;
  desc: string;
};

export type PcbReviewItem = {
  name: string;
  role: string;
  rating: number;
  project: string;
  comment: string;
  date?: string;
  verified?: boolean;
};

export type PcbPageConfig = {
  hero_eyebrow: string;
  hero_title: string;
  hero_subtitle: string;
  hero_body: string;
  hero_chips: string[];
  services_title: string;
  services: PcbServiceCard[];
  flow_title: string;
  flow: PcbFlowStep[];
  reviews_title: string;
  reviews: PcbReviewItem[];
  contact_blurb: string;
};

const ACCENTS: PcbCardAccent[] = ["orange", "blue", "cyan", "navy"];

export const DEFAULT_PCB_PAGE: PcbPageConfig = {
  hero_eyebrow: "PCB design · Fabrication · SMT assembly · Islamabad / Pakistan",
  hero_title: "Electronics Project Design",
  hero_subtitle: "From Idea to Finished Board",
  hero_body:
    "We design your complete electronics project — schematic, component selection and PCB layout — then take it through prototyping, testing, fabrication, assembly and component sourcing.",
  hero_chips: [
    "Schematic & PCB Design",
    "Prototype & Testing",
    "PCB Fab & Assembly",
    "Component Sourcing",
    "Equipment Supply",
  ],
  services_title: "Design First, Full Service",
  services: [
    {
      title: "Complete Project Design",
      desc: "Our core service: we turn your idea into a working design — schematic, component selection, PCB layout, DFM review and production-ready files.",
      image:
        "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=80",
      tags: [
        "Schematic Capture",
        "Component Selection",
        "Layout & Routing",
        "DFM Check",
        "Gerber / ODB++",
        "Prototype Testing",
      ],
      accent: "orange",
    },
    {
      title: "Fabrication & Assembly",
      desc: "Complete PCB manufacturing and SMT assembly under one roof.",
      image:
        "https://images.unsplash.com/photo-1581092918056-0c4c3faabfeb?auto=format&fit=crop&w=1200&q=80",
      tags: ["1–48 layers", "HDI / Flex", "SMT Assembly", "Turnkey", "AOI & X-Ray", "Functional Test"],
      accent: "blue",
    },
    {
      title: "Component Sourcing",
      desc: "Global component procurement with authentic parts at competitive pricing.",
      image:
        "https://images.unsplash.com/photo-1555617981-894e8c8f8d4b?auto=format&fit=crop&w=1200&q=80",
      tags: [
        "Authentic Guarantee",
        "Hard-to-Find Parts",
        "BOM Consolidation",
        "Competitive Pricing",
        "Lead Time Optimization",
      ],
      accent: "cyan",
    },
    {
      title: "Equipment Supply",
      desc: "Production & test equipment: reflow ovens, pick-and-place, soldering stations, and inspection systems.",
      image:
        "https://images.unsplash.com/photo-1581092160562-40aa08e78837?auto=format&fit=crop&w=1200&q=80",
      tags: ["Reflow", "Pick & Place", "Soldering", "Inspection"],
      accent: "navy",
    },
  ],
  flow_title: "Schematic & PCB Design Flow",
  flow: [
    { title: "Schematic Capture", desc: "Multi-sheet, BOM creation, simulation" },
    { title: "Component Selection", desc: "Availability / lifecycle / alternates" },
    { title: "PCB Layout", desc: "Stackup, impedance, routing, DFM" },
    { title: "Output Files", desc: "Gerber, drill, pick&place, 3D PDF" },
  ],
  reviews_title: "Client Reviews & Engineering Testimonials",
  reviews: [
    {
      name: "Engr. Bilal Farooq",
      role: "Lead Hardware Engineer · IoT Dynamics (Lahore)",
      rating: 5,
      project: "4-Layer Impedance-Controlled Gateway",
      comment:
        "Fastest PCB turnaround in Pakistan. Received assembled 4-layer boards with clean SMT solder joints within 7 days. Their pre-fab DFM review flagged an overlapping trace that saved our sprint.",
      date: "2 weeks ago",
      verified: true,
    },
    {
      name: "Dr. Usman Tariq",
      role: "Robotics & Embedded Systems Lab · NUST (Islamabad)",
      rating: 5,
      project: "Custom Drone Flight Controller & SMT Assembly",
      comment:
        "SmartZone is hands-down the most reliable partner for high-precision SMD & BGA assembly in Pakistan. Board quality and finish matched international standards.",
      date: "3 weeks ago",
      verified: true,
    },
    {
      name: "Hamza Siddiqui",
      role: "Hardware Architect · Smart Metering Solutions (Karachi)",
      rating: 5,
      project: "Industrial Power & RS485 Sensor Board",
      comment:
        "Sourcing genuine STM32 ICs and passives was seamless. BOM consolidation + turnkey fabrication saved us both time and import hassles.",
      date: "1 month ago",
      verified: true,
    },
    {
      name: "Ayesha Malik",
      role: "Co-Founder · AgroTech Automations (Rawalpindi)",
      rating: 5,
      project: "Solar LoRa Node Prototyping",
      comment:
        "From schematic review to delivering assembled boards at our doorstep, the engineering support was exceptional. Highly recommended for hardware startups in Pakistan.",
      date: "1 month ago",
      verified: true,
    },
  ],
  contact_blurb:
    "Electronics project design — schematic, PCB layout and testing — with fabrication, assembly, component sourcing and equipment supply.",
};

function parseUnknown(value: unknown): unknown {
  if (value == null) return null;
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return parseJsonSetting(value, null);
    }
  }
  return value;
}

function normalizeAccent(value: unknown, fallback: PcbCardAccent): PcbCardAccent {
  const raw = String(value ?? "").trim().toLowerCase();
  return (ACCENTS.find((item) => item === raw) as PcbCardAccent | undefined) ?? fallback;
}

function normalizeTags(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => String(item ?? "").trim()).filter(Boolean).slice(0, 12);
  }
  if (typeof value === "string") {
    return value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 12);
  }
  return [];
}

function normalizeService(
  row: Partial<PcbServiceCard> | null | undefined,
  index: number,
): PcbServiceCard {
  const fallback = DEFAULT_PCB_PAGE.services[index] ?? DEFAULT_PCB_PAGE.services[0];
  return {
    title: String(row?.title ?? fallback.title).trim() || fallback.title,
    desc: String(row?.desc ?? fallback.desc).trim() || fallback.desc,
    image: String(row?.image ?? fallback.image).trim() || fallback.image,
    tags: normalizeTags(row?.tags).length ? normalizeTags(row?.tags) : [...fallback.tags],
    accent: normalizeAccent(row?.accent, fallback.accent),
  };
}

function normalizeFlow(row: Partial<PcbFlowStep> | null | undefined, index: number): PcbFlowStep {
  const fallback = DEFAULT_PCB_PAGE.flow[index] ?? DEFAULT_PCB_PAGE.flow[0];
  return {
    title: String(row?.title ?? fallback.title).trim() || fallback.title,
    desc: String(row?.desc ?? fallback.desc).trim() || fallback.desc,
  };
}

function normalizeReview(
  row: Partial<PcbReviewItem> | null | undefined,
  index: number,
): PcbReviewItem {
  const fallback = DEFAULT_PCB_PAGE.reviews[index] ?? DEFAULT_PCB_PAGE.reviews[0];
  const r = Number(row?.rating);
  return {
    name: String(row?.name ?? fallback.name).trim() || fallback.name,
    role: String(row?.role ?? fallback.role).trim() || fallback.role,
    rating: Number.isFinite(r) && r >= 1 && r <= 5 ? Math.round(r) : fallback.rating,
    project: String(row?.project ?? fallback.project).trim() || fallback.project,
    comment: String(row?.comment ?? fallback.comment).trim() || fallback.comment,
    date: String(row?.date ?? fallback.date ?? "Recent").trim(),
    verified: row?.verified ?? fallback.verified ?? true,
  };
}

export function emptyPcbServiceCard(): PcbServiceCard {
  return {
    title: "New service",
    desc: "Describe this PCB service.",
    image: "",
    tags: ["Tag"],
    accent: "orange",
  };
}

export function emptyPcbFlowStep(): PcbFlowStep {
  return { title: "New step", desc: "Describe this step." };
}

export function emptyPcbReview(): PcbReviewItem {
  return {
    name: "New Client",
    role: "Hardware Developer · Islamabad",
    rating: 5,
    project: "2-Layer Microcontroller PCB",
    comment: "High quality PCB fabrication with fast delivery.",
    date: "Just now",
    verified: true,
  };
}

export function defaultPcbPage(): PcbPageConfig {
  return {
    ...DEFAULT_PCB_PAGE,
    hero_chips: [...DEFAULT_PCB_PAGE.hero_chips],
    services: DEFAULT_PCB_PAGE.services.map((card) => ({ ...card, tags: [...card.tags] })),
    flow: DEFAULT_PCB_PAGE.flow.map((step) => ({ ...step })),
    reviews: DEFAULT_PCB_PAGE.reviews.map((r) => ({ ...r })),
  };
}

export function resolvePcbPage(settings?: Record<string, unknown> | null): PcbPageConfig {
  const raw = parseUnknown(settings?.[PCB_PAGE_KEY]);
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return defaultPcbPage();
  const obj = raw as Partial<PcbPageConfig>;
  const services = Array.isArray(obj.services)
    ? obj.services.map((row, i) => normalizeService(row, i))
    : defaultPcbPage().services;
  const flow = Array.isArray(obj.flow)
    ? obj.flow.map((row, i) => normalizeFlow(row, i))
    : defaultPcbPage().flow;
  const chips = Array.isArray(obj.hero_chips)
    ? obj.hero_chips.map((item) => String(item ?? "").trim()).filter(Boolean)
    : defaultPcbPage().hero_chips;
  const reviews = Array.isArray(obj.reviews)
    ? obj.reviews.map((row, i) => normalizeReview(row, i))
    : defaultPcbPage().reviews;

  return {
    hero_eyebrow: String(obj.hero_eyebrow ?? DEFAULT_PCB_PAGE.hero_eyebrow).trim() || DEFAULT_PCB_PAGE.hero_eyebrow,
    hero_title: String(obj.hero_title ?? DEFAULT_PCB_PAGE.hero_title).trim() || DEFAULT_PCB_PAGE.hero_title,
    hero_subtitle:
      String(obj.hero_subtitle ?? DEFAULT_PCB_PAGE.hero_subtitle).trim() || DEFAULT_PCB_PAGE.hero_subtitle,
    hero_body: String(obj.hero_body ?? DEFAULT_PCB_PAGE.hero_body).trim() || DEFAULT_PCB_PAGE.hero_body,
    hero_chips: chips.length ? chips : defaultPcbPage().hero_chips,
    services_title:
      String(obj.services_title ?? DEFAULT_PCB_PAGE.services_title).trim() || DEFAULT_PCB_PAGE.services_title,
    services: services.length ? services : defaultPcbPage().services,
    flow_title: String(obj.flow_title ?? DEFAULT_PCB_PAGE.flow_title).trim() || DEFAULT_PCB_PAGE.flow_title,
    flow: flow.length ? flow : defaultPcbPage().flow,
    reviews_title:
      String(obj.reviews_title ?? DEFAULT_PCB_PAGE.reviews_title).trim() ||
      DEFAULT_PCB_PAGE.reviews_title,
    reviews: reviews.length ? reviews : defaultPcbPage().reviews,
    contact_blurb:
      String(obj.contact_blurb ?? DEFAULT_PCB_PAGE.contact_blurb).trim() || DEFAULT_PCB_PAGE.contact_blurb,
  };
}
