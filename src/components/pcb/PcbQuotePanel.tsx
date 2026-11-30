import { Link } from "@tanstack/react-router";
import {
  PcbInstantCalculator,
  type ActiveTabType,
  type PcbSpecs,
} from "@/components/pcb/PcbInstantCalculator";
import { PCB_QUOTE_INTROS } from "@/lib/pcb-quote-intro";
import { cn } from "@/lib/utils";

type Props = {
  activeTab: ActiveTabType;
  whatsappPhone: string;
  onApplySpecs?: (specs: PcbSpecs) => void;
  /** On /pcb: cross-links switch tab in-place instead of /quote navigation */
  embedded?: boolean;
  onTabChange?: (tab: ActiveTabType) => void;
  className?: string;
};

const EMBEDDED_TABS: { id: ActiveTabType; label: string }[] = [
  { id: "fabrication", label: "PCB fab & PCBA" },
  { id: "project_design", label: "Project design" },
  { id: "component_sourcing", label: "BOM sourcing" },
  { id: "equipment_supply", label: "Equipment" },
];

export function PcbQuotePanel({
  activeTab,
  whatsappPhone,
  onApplySpecs,
  embedded = false,
  onTabChange,
  className,
}: Props) {
  const intro = PCB_QUOTE_INTROS[activeTab];

  const crossLink = intro.crossLink ? (
    <p className="mt-4 text-sm text-slate-600">
      {intro.crossLink.prompt}{" "}
      {embedded && onTabChange ? (
        <button
          type="button"
          onClick={() => onTabChange(intro.crossLink!.service)}
          className="font-semibold text-[#0052B4] underline-offset-2 hover:text-[#00A3E0] hover:underline"
        >
          {intro.crossLink.label}
        </button>
      ) : (
        <Link
          to="/quote"
          search={{ service: intro.crossLink.service }}
          className="font-semibold text-[#0052B4] underline-offset-2 hover:text-[#00A3E0] hover:underline"
        >
          {intro.crossLink.label}
        </Link>
      )}
    </p>
  ) : null;

  const embeddedTabs =
    embedded && onTabChange ? (
      <div role="tablist" aria-label="Quote type" className="mb-5 flex flex-wrap gap-2">
        {EMBEDDED_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => onTabChange(tab.id)}
            className={cn(
              "rounded-lg border px-3 py-1.5 text-xs font-semibold transition",
              activeTab === tab.id
                ? "border-[#0052B4] bg-[#F0F7FF] text-[#0052B4]"
                : "border-slate-200 bg-white text-slate-600 hover:border-[#0052B4]/40",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>
    ) : null;

  // Embedded on /pcb: the page already has an <h1>, a hero and service cards — keep this compact.
  if (embedded) {
    return (
      <div className={cn("w-full", className)}>
        {embeddedTabs}
        <PcbInstantCalculator
          activeTab={activeTab}
          onTabChange={onTabChange}
          onApplySpecs={onApplySpecs}
          whatsappPhone={whatsappPhone}
          hideTopCards
          compactForm
        />
      </div>
    );
  }

  return (
    <main className={cn("wrap pj w-full", className)}>
      <header className="mb-6 max-w-3xl sm:mb-8">
        <h1 className="text-2xl font-bold tracking-tight text-[#0B192C] sm:text-3xl lg:text-[2rem]">
          {intro.title}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#2D3F5E] sm:text-base">{intro.body}</p>
        {crossLink}
      </header>

      <PcbInstantCalculator
        activeTab={activeTab}
        onTabChange={onTabChange}
        onApplySpecs={onApplySpecs}
        whatsappPhone={whatsappPhone}
        hideTopCards
        compactForm
      />
    </main>
  );
}
