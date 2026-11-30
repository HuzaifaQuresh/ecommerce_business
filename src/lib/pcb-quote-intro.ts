import type { ActiveTabType } from "@/components/pcb/PcbInstantCalculator";

export type PcbQuoteIntro = {
  title: string;
  body: string;
  crossLink?: { prompt: string; label: string; service: ActiveTabType };
};

export const PCB_QUOTE_INTROS: Record<ActiveTabType, PcbQuoteIntro> = {
  project_design: {
    title: "Complete Project Quote",
    body: "From idea to working board: schematic, PCB design, prototype, testing and firmware. Tell us what you need and our engineers will send you a quote.",
    crossLink: {
      prompt: "Already have Gerber files?",
      label: "Go to PCB fabrication quote",
      service: "fabrication",
    },
  },
  fabrication: {
    title: "PCB Fabrication & Assembly Quote",
    body: "Upload Gerbers or configure layers, size, and quantity for instant pricing. Optional SMT assembly, stencil, and delivery across Pakistan.",
    crossLink: {
      prompt: "Starting from an idea only?",
      label: "Request complete project design",
      service: "project_design",
    },
  },
  component_sourcing: {
    title: "Component Sourcing & BOM Quote",
    body: "Upload your Bill of Materials for consolidated genuine-part pricing. We handle import, alternates, and kitting for your assembly line.",
    crossLink: {
      prompt: "Need PCBs fabricated too?",
      label: "Open fabrication quote",
      service: "fabrication",
    },
  },
  equipment_supply: {
    title: "Equipment & Lab Tools Quote",
    body: "Request pricing on SMT lines, reflow ovens, scopes, power supplies, and inspection gear — with local warranty and setup in Pakistan.",
  },
};
