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
    icon: CircuitBoard,
  },
  {
    id: "project_design" as ActiveTabType,
    label: "Complete Project Design",
    icon: Cpu,
  },
  {
    id: "component_sourcing" as ActiveTabType,
    label: "Component Sourcing",
    icon: PackageSearch,
  },
  {
    id: "equipment_supply" as ActiveTabType,
    label: "Equipment Supply",
    icon: Wrench,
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
      {/* COMPACT TOP HEADER - SHANGHAI ELEC STYLE */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#07152B] via-[#0B2545] to-[#0E325E] pb-8 pt-6 text-white sm:pb-10 sm:pt-8">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_50%_at_50%_0%,rgba(0,163,224,0.18),transparent_70%)]" />

        <PageContainer className="relative z-10 py-0 sm:py-0">
          {/* Breadcrumb / Back button */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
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
              <span className="font-semibold text-[#00A3E0]">Online Quotation</span>
            </div>
          </div>

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#00A3E0]/40 bg-[#00A3E0]/15 px-3 py-0.5 text-xs font-semibold text-[#00A3E0]">
                <Sparkles className="h-3 w-3 text-[#FF7A00]" />
                INSTANT ONLINE QUOTE & SPEC CALCULATOR
              </div>
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl lg:text-4xl">
                {activeTab === "fabrication" && "Online PCB Fabrication & SMT Assembly Quote"}
                {activeTab === "project_design" && "Complete Project Design & Hardware R&D"}
                {activeTab === "component_sourcing" && "Component Sourcing & BOM Pricing"}
                {activeTab === "equipment_supply" && "Equipment Supply & Testing Tools Quote"}
              </h1>
            </div>

            {/* Quick trust badges */}
            <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-300">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                IPC-A-610 Class 2
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1">
                <Clock className="h-3.5 w-3.5 text-[#00A3E0]" />
                3-5 Days Turnaround
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1">
                <Truck className="h-3.5 w-3.5 text-amber-400" />
                Nationwide Delivery
              </span>
            </div>
          </div>
        </PageContainer>
      </section>

      {/* COMPACT SERVICE SWITCHER PILLS + FORM DIRECTLY UNDER */}
      <section className="relative -mt-4 z-20">
        <PageContainer className="py-0 sm:py-0">
          {/* Service Switcher Tabs (clean compact pills, not giant cards) */}
          <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200/80 bg-white p-2 shadow-sm">
            <span className="hidden sm:inline-block px-3 text-xs font-bold uppercase tracking-wider text-slate-400">
              Service:
            </span>
            {SERVICE_TABS.map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleTabChange(tab.id)}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-all cursor-pointer",
                    isSelected
                      ? "bg-[#0052B4] text-white shadow-md shadow-blue-600/20"
                      : "bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* THE FORM DIRECTLY (No duplicate cards) */}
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
