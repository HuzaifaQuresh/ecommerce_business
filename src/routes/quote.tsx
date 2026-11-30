import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { z } from "zod";
import { type PcbSpecs, type ActiveTabType } from "@/components/pcb/PcbInstantCalculator";
import { PcbQuotePanel } from "@/components/pcb/PcbQuotePanel";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { contactPhoneFromSettings, DEFAULT_RECEIPT_DETAILS } from "@/lib/storefront-contact";
import { buildPageHead, ldJsonScript, servicePageJsonLd } from "@/lib/seo";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";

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
            description:
              "Instant quotation engine for custom PCB manufacturing, SMT assembly, and electronic hardware design.",
            path: "/quote",
            serviceTypes: [
              "PCB Fabrication",
              "SMT PCB Assembly",
              "Hardware Project Design",
              "BOM Component Sourcing",
            ],
          }),
        ),
      ],
    }),
  component: QuotePage,
});

function QuotePage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { data: settings } = useSiteSettings();

  const initialService = (search.service as ActiveTabType) || "fabrication";
  const [activeTab, setActiveTab] = useState<ActiveTabType>(initialService);

  useEffect(() => {
    if (search.service && search.service !== activeTab) {
      setActiveTab(search.service as ActiveTabType);
    }
  }, [search.service]);

  const contactPhone = contactPhoneFromSettings(settings) || DEFAULT_RECEIPT_DETAILS.phone;

  const handleApplySpecs = (_specs: PcbSpecs) => {
    toast.success("Specifications saved. Submit your quote request when ready.");
  };

  const handleTabChange = (tab: ActiveTabType) => {
    setActiveTab(tab);
    navigate({
      to: "/quote",
      search: { service: tab },
      replace: true,
    });
  };

  return (
    <div className="min-h-[60vh] bg-[#F8FAFD] text-slate-900 pb-16">
      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:py-12">
        <div className="mb-6">
          <Link
            to="/pcb"
            className="inline-flex items-center gap-2 text-sm font-medium text-[#0052B4] hover:text-[#00A3E0]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to PCB Services
          </Link>
        </div>

        <PcbQuotePanel
          activeTab={activeTab}
          onTabChange={handleTabChange}
          onApplySpecs={handleApplySpecs}
          whatsappPhone={contactPhone}
        />
      </div>
    </div>
  );
}
