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
      aria-label={`${service.title} — view service`}
      className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-[#E7EDF6] bg-white p-5 shadow-[0_10px_26px_-12px_rgba(179,199,221,0.6)] transition-all duration-300 hover:-translate-y-1 hover:border-[#0052B4]/35 hover:shadow-[0_20px_40px_-14px_rgba(0,82,180,0.25)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0052B4] focus-visible:ring-offset-2 sm:p-6"
    >
      <span
        aria-hidden
        className="absolute inset-x-0 top-0 h-1 origin-left scale-x-0 bg-gradient-to-r from-[#0052B4] to-[#00A3E0] transition-transform duration-300 group-hover:scale-x-100"
      />
      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#EEF4FA] text-[#0052B4] transition-colors group-hover:bg-[#0052B4] group-hover:text-white">
        <Icon className="h-6 w-6" strokeWidth={1.8} />
      </span>
      <p className="mt-4 text-[11px] font-bold uppercase tracking-wider text-[#FF7A00]">
        {service.badge}
      </p>
      <h3 className="mt-1 text-[17px] font-bold leading-snug text-[#0B192C] transition-colors group-hover:text-[#0052B4]">
        {service.title}
      </h3>
      <p className="mt-2 line-clamp-4 text-sm leading-relaxed text-[#2D3F5E]">{service.summary}</p>
      <p
        className="mb-4 mt-3 truncate text-xs font-medium text-slate-500"
        title={service.tags.join(" · ")}
      >
        {service.tags.slice(0, 2).join(" · ")}
      </p>
      <span className="mt-auto inline-flex items-center gap-1.5 border-t border-slate-100 pt-4 text-sm font-bold text-[#0052B4]">
        View service
        <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
      </span>
    </Link>
  );
}
