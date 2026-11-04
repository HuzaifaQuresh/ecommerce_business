import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { z } from "zod";
import { PcbInstantCalculator, type PcbSpecs, type ActiveTabType } from "@/components/pcb/PcbInstantCalculator";
import { PageContainer } from "@/components/site/PageLayout";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { contactPhoneFromSettings, DEFAULT_RECEIPT_DETAILS } from "@/lib/storefront-contact";
import { buildPageHead, ldJsonScript, servicePageJsonLd } from "@/lib/seo";
import {
  ArrowLeft,
  Cpu,
  ShieldCheck,
  Sparkles,
  Clock,
  Truck,
  CheckCircle2,
  PackageSearch,
  CircuitBoard,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const searchSchema = z.object({
  service: z
    .enum(["fabrication", "project_design", "component_sourcing", "equipment_supply"])
    .catch("fabrication")
    .optional(),
});

export const Route = createFileRoute("/quote")({
  validateSearch: searchSchema,
  head: () =>
    buildPageHead({
      title: "Online PCB & Hardware Quote Calculator | SmartZone Pakistan",
      description:
        "Instant online PCB fabrication and assembly quotation portal. Upload Gerber and BOM files for fast turnaround manufacturing in Pakistan.",
      path: "/quote",
      keywords:
        "PCB calculator Pakistan, online PCB quote, PCB fabrication cost, SMT assembly pricing, Gerber viewer, BOM pricing Pakistan",
      scripts: [
        ldJsonScript(
          servicePageJsonLd({
            name: "SmartZone Online PCB Quote & Manufacturing Calculator",
            description: "Instant quotation engine for custom PCB manufacturing, SMT assembly, and electronic hardware design.",
            path: "/quote",
            serviceTypes: [
              "PCB Fabrication",
              "SMT PCB Assembly",
              "Hardware Project Design",
              "BOM Component Sourcing",
            ],
          })
        ),
      ],
    }),
  component: QuotePage,
});

const SERVICE_TABS = [
  {
    id: "fabrication" as ActiveTabType,
    label: "PCB Fabrication & Assembly",
    badge: "Instant Gerber Quote",
    icon: CircuitBoard,
    desc: "1-12 Layers, FR-4/Aluminum, Turnkey SMT & Stencils",
  },
  {
    id: "project_design" as ActiveTabType,
    label: "Complete Project Design",
    badge: "Hardware R&D",
    icon: Cpu,
    desc: "Schematic capture, PCB layout, MCU firmware & prototypes",
  },
  {
    id: "component_sourcing" as ActiveTabType,
    label: "Component Sourcing",
    badge: "Turnkey BOM",
    icon: PackageSearch,
    desc: "Original active/passive ICs, reels, BOM kitting in Pakistan",
  },
  {
    id: "equipment_supply" as ActiveTabType,
    label: "Equipment Supply",
    badge: "Industrial Tools",
    icon: Wrench,
    desc: "SMT pick & place, reflow ovens, solder stations & testers",
  },
];

function QuotePage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { data: settings } = useSiteSettings();

  const initialService = (search.service as ActiveTabType) || "fabrication";
  const [activeTab, setActiveTab] = useState<ActiveTabType>(initialService);

  // Sync tab from URL query param if it changes
  useEffect(() => {
    if (search.service && search.service !== activeTab) {
      setActiveTab(search.service as ActiveTabType);
    }
  }, [search.service]);

  const handleTabChange = (newTab: ActiveTabType) => {
    setActiveTab(newTab);
    navigate({
      to: "/quote",
      search: { service: newTab },
      replace: true,
    });
  };

  const contactPhone = contactPhoneFromSettings(settings) || DEFAULT_RECEIPT_DETAILS.phone;

  const handleApplySpecs = (specs: PcbSpecs) => {
    toast.success("Specifications calculated! You can send quote directly to WhatsApp or contact team.");
  };

  return (
    <div className="min-h-screen bg-[#F8FAFD] text-slate-900 pb-16">
      {/* TOP HERO & BREADCRUMB - SHANGHAI ELEC STYLE */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#07152B] via-[#0B2545] to-[#0E325E] pb-12 pt-8 text-white sm:pb-16 sm:pt-10">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_50%_at_50%_0%,rgba(0,163,224,0.18),transparent_70%)]" />

        <PageContainer className="relative z-10 py-0 sm:py-0">
          {/* Breadcrumb / Back button */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
            <Link
              to="/pcb"
              className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 font-medium text-white transition hover:bg-white/20"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to PCB Services
            </Link>

            <div className="flex items-center gap-2 text-slate-300">
              <Link to="/" className="hover:text-white">Home</Link>
              <span>/</span>
              <Link to="/pcb" className="hover:text-white">PCB Services</Link>
              <span>/</span>
              <span className="font-semibold text-[#00A3E0]">Instant Quote</span>
            </div>
          </div>

          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#00A3E0]/40 bg-[#00A3E0]/15 px-3.5 py-1 text-xs font-semibold text-[#00A3E0] sm:text-sm">
              <Sparkles className="h-3.5 w-3.5 text-[#FF7A00]" />
              ONLINE QUOTATION & ENGINEERING CALCULATOR
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
              Instant Online PCB & Hardware Quotation
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base lg:text-lg">
              Upload Gerber, BOM, and CPL files or configure your hardware specifications for instant pricing.
              All fabrication and SMT assembly follow strict IPC-A-610 Class 2 standards with delivery across Pakistan.
            </p>
          </div>

          {/* Quick value props pill bar */}
          <div className="mt-6 flex flex-wrap items-center gap-4 border-t border-white/10 pt-4 text-xs font-medium text-slate-300 sm:text-sm">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              100% E-Tested & DFM Checked
            </div>
            <div className="flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-[#00A3E0]" />
              Express 3-5 Days Available
            </div>
            <div className="flex items-center gap-1.5">
              <Truck className="h-4 w-4 text-amber-400" />
              Nationwide Delivery Across Pakistan
            </div>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              Customs & Clearance Handled
            </div>
          </div>
        </PageContainer>
      </section>

      {/* SERVICE SELECTOR TABS - SHANGHAI ELEC STYLE */}
      <section className="relative -mt-6 z-20">
        <PageContainer className="py-0 sm:py-0">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {SERVICE_TABS.map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleTabChange(tab.id)}
                  className={cn(
                    "flex flex-col text-left rounded-2xl p-4 sm:p-5 transition-all duration-200 border cursor-pointer shadow-md",
                    isSelected
                      ? "bg-white border-[#0052B4] ring-2 ring-[#0052B4]/25 shadow-lg shadow-blue-500/10 -translate-y-1"
                      : "bg-white/95 hover:bg-white border-slate-200 hover:border-slate-300 text-slate-600 hover:-translate-y-0.5"
                  )}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span
                      className={cn(
                        "flex h-9 w-9 items-center justify-center rounded-xl transition",
                        isSelected
                          ? "bg-[#0052B4] text-white"
                          : "bg-slate-100 text-slate-600"
                      )}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span
                      className={cn(
                        "text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider",
                        isSelected
                          ? "bg-blue-50 text-[#0052B4]"
                          : "bg-slate-100 text-slate-500"
                      )}
                    >
                      {tab.badge}
                    </span>
                  </div>

                  <h3
                    className={cn(
                      "text-base font-bold transition",
                      isSelected ? "text-[#0052B4]" : "text-slate-900"
                    )}
                  >
                    {tab.label}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 line-clamp-2 leading-relaxed">
                    {tab.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </PageContainer>
      </section>

      {/* CALCULATOR MAIN CONTAINER */}
      <section className="mt-8">
        <PageContainer className="py-0 sm:py-0">
          <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white p-4 sm:p-7 shadow-sm">
            <PcbInstantCalculator
              activeTab={activeTab}
              onTabChange={handleTabChange}
              onApplySpecs={handleApplySpecs}
              whatsappPhone={contactPhone}
              hideTopCards={true}
            />
          </div>
        </PageContainer>
      </section>
    </div>
  );
}
