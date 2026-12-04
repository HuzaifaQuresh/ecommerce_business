import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Box,
  CircuitBoard,
  Cpu,
  FileCheck2,
  History,
  Layers,
  ShieldCheck,
  Waves,
  type LucideIcon,
} from "lucide-react";
import {
  PCB_DESIGN_SERVICES,
  type PcbDesignService,
  type PcbDesignServiceIcon,
} from "@/lib/pcb-design-services";
import { cn } from "@/lib/utils";

const ICONS: Record<PcbDesignServiceIcon, LucideIcon> = {
  layers: Layers,
  schematic: CircuitBoard,
  chip: Cpu,
  signal: Waves,
  rewind: History,
  files: FileCheck2,
  cube: Box,
  check: ShieldCheck,
};

/** Icon for a design service (used on the cards and the service page). */
export function PcbServiceIcon({
  icon,
  className,
}: {
  icon: PcbDesignServiceIcon;
  className?: string;
}) {
  const Icon = ICONS[icon];
  return <Icon className={className} strokeWidth={1.9} />;
}

type Props = {
  /** Hide one service (e.g. the page you are on). */
  excludeSlug?: string;
  className?: string;
};

/** Grid of PCB design & engineering service cards, each linking to its own page. */
export function PcbDesignServiceCards({ excludeSlug, className }: Props) {
  const list = PCB_DESIGN_SERVICES.filter((s) => s.slug !== excludeSlug);
  return (
    <div className={cn("grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4", className)}>
      {list.map((s) => (
        <PcbDesignServiceCard key={s.slug} service={s} />
      ))}
    </div>
  );
}

function PcbDesignServiceCard({ service }: { service: PcbDesignService }) {
  const Icon = ICONS[service.icon];
  return (
    <Link
      to="/pcb-services/$slug"
      params={{ slug: service.slug }}
      className="group flex flex-col rounded-2xl border border-[#E7EDF6] bg-white p-5 shadow-[0_10px_26px_-10px_rgba(179,199,221,0.55)] transition-all duration-300 hover:-translate-y-1 hover:border-[#0052B4]/40 hover:shadow-[0_20px_40px_-12px_rgba(0,82,180,0.22)]"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0052B4] to-[#00A3E0] text-white shadow-sm">
          <Icon className="h-5 w-5" strokeWidth={1.9} />
        </span>
        <span className="rounded-full border border-blue-100 bg-blue-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#0052B4]">
          {service.badge}
        </span>
      </div>
      <h3 className="mt-4 text-base font-bold leading-snug text-[#0B192C] transition-colors group-hover:text-[#0052B4]">
        {service.title}
      </h3>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-[#2D3F5E]">{service.summary}</p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {service.tags.slice(0, 3).map((t) => (
          <span
            key={t}
            className="rounded-full border border-slate-200/70 bg-[#EEF4FA] px-2.5 py-0.5 text-[11px] font-semibold text-[#1F3A60]"
          >
            {t}
          </span>
        ))}
      </div>
      <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-[#0052B4]">
        View service
        <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
      </span>
    </Link>
  );
}
