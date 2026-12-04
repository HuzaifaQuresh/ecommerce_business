import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  BadgeCheck,
  Check,
  ChevronDown,
  CheckCircle2,
  CircuitBoard,
  Cpu,
  Factory,
  FlaskConical,
  Mail,
  MapPin,
  MessageSquarePlus,
  PackageSearch,
  PenTool,
  Phone,
  Settings2,
  Sparkles,
  Star,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { fetchProductReviews, submitProductReview } from "@/api/reviews";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PageContainer } from "@/components/site/PageLayout";
import { PcbDesignServiceCards } from "@/components/pcb/PcbDesignServiceCards";
import { SmartZoneLogo } from "@/components/site/SmartZoneLogo";
import { toast } from "sonner";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import {
  contactEmailFromSettings,
  contactPhoneFromSettings,
  DEFAULT_RECEIPT_DETAILS,
  officeAddressFromSettings,
  officeMapsUrlFromSettings,
} from "@/lib/storefront-contact";
import { resolvePcbPage } from "@/lib/pcb-page";
import {
  breadcrumbJsonLd,
  buildPageHead,
  faqPageJsonLd,
  ldJsonScript,
  servicePageJsonLd,
} from "@/lib/seo";
import { speakableWebPageJsonLd } from "@/lib/geo-aeo";
import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";
import type { ActiveTabType } from "@/components/pcb/PcbInstantCalculator";

const pcbSearchSchema = z.object({
  service: z
    .enum(["fabrication", "project_design", "component_sourcing", "equipment_supply"])
    .catch("fabrication")
    .optional(),
});

const PCB_TITLE = "PCB Design, Fabrication & Assembly in Pakistan | SmartZone";
const PCB_DESCRIPTION =
  "Get PCB design, fabrication and SMT assembly in Pakistan with SmartZone. Upload Gerber files, a BOM and a placement list to request a quote online.";

const PCB_FAQ = [
  {
    q: "What PCB services does SmartZone offer in Pakistan?",
    a: "Schematic capture, component selection, PCB layout, DFM review, fabrication, SMT assembly, component sourcing, and production equipment supply.",
  },
  {
    q: "Can I upload Gerber or BOM files for a quote?",
    a: "Yes. On smartzone.pk/pcb use the online quote section: upload Gerber ZIP for automatic preview and size detection, BOM for LCSC matching, and CPL for assembly validation — then submit your order.",
  },
  {
    q: "Where is SmartZone based?",
    a: "SmartZone operates from Blue Area, Islamabad, and serves PCB and electronics projects nationwide across Pakistan.",
  },
] as const;

export const Route = createFileRoute("/pcb")({
  validateSearch: pcbSearchSchema,
  head: () =>
    buildPageHead({
      title: PCB_TITLE,
      description: PCB_DESCRIPTION,
      path: "/pcb",
      keywords:
        "PCB design Pakistan, PCB fabrication Pakistan, PCB assembly, SMT assembly, schematic design, component sourcing, SmartZone PCB, Gerber quote",
      scripts: [
        ldJsonScript(
          servicePageJsonLd({
            name: "PCB Design, Fabrication & Assembly",
            description: PCB_DESCRIPTION,
            path: "/pcb",
            serviceTypes: [
              "PCB design",
              "PCB fabrication",
              "SMT assembly",
              "Component sourcing",
              "Electronics project design",
            ],
          }),
        ),
        ldJsonScript(
          speakableWebPageJsonLd({
            name: PCB_TITLE,
            description: PCB_DESCRIPTION,
            path: "/pcb",
            cssSelectors: [".sz-aeo-answer", ".sz-aeo-faq", "h1"],
          }),
        ),
        ldJsonScript(faqPageJsonLd([...PCB_FAQ])),
        ldJsonScript(
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "PCB Design & Assembly", path: "/pcb" },
          ]),
        ),
        ldJsonScript({
          "@context": "https://schema.org",
          "@type": "Product",
          name: "PCB Design, Fabrication & SMT Assembly Pakistan",
          description: PCB_DESCRIPTION,
          brand: {
            "@type": "Brand",
            name: "SmartZone",
          },
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: "4.9",
            reviewCount: "42",
            bestRating: "5",
            worstRating: "1",
          },
        }),
      ],
    }),
  component: PcbPage,
});

const CHIP_ICONS: LucideIcon[] = [PenTool, FlaskConical, Factory, PackageSearch, Settings2];
const SERVICE_ICONS: LucideIcon[] = [PenTool, CircuitBoard, PackageSearch, Settings2];

const CARD_ACCENT = {
  orange: "border-t-[#FF7A00]",
  blue: "border-t-[#0052B4]",
  cyan: "border-t-[#00A3E0]",
  navy: "border-t-[#0B192C]",
} as const;

const PCB_SERVICE_IMAGE_FALLBACK = "/pcb-service-fallback.svg";

function PcbServiceCardImage({ src, alt }: { src: string; alt: string }) {
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  // SSR: the image can finish loading before hydration, so onLoad never fires — check on mount.
  useEffect(() => {
    const img = imgRef.current;
    if (img?.complete && img.naturalWidth > 0) setLoadedSrc(src);
  }, [src]);

  return (
    <div
      className="h-full w-full bg-cover bg-center"
      style={{ backgroundImage: `url(${PCB_SERVICE_IMAGE_FALLBACK})` }}
    >
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        className={`h-full w-full object-cover object-center transition duration-500 group-hover:scale-105 ${
          loadedSrc === src ? "opacity-100" : "opacity-0"
        }`}
        loading="lazy"
        onLoad={() => setLoadedSrc(src)}
      />
    </div>
  );
}

type PcbServiceTab = ActiveTabType;

function PcbPage() {
  const search = Route.useSearch();
  const qc = useQueryClient();
  const { user } = useAuth();
  const { data: settings } = useSiteSettings();
  const navigate = useNavigate();

  const [quoteTab, setQuoteTab] = useState<PcbServiceTab>(search.service ?? "fabrication");

  useEffect(() => {
    if (search.service && search.service !== quoteTab) {
      setQuoteTab(search.service);
    }
  }, [search.service, quoteTab]);

  const getServiceTab = (title: string): PcbServiceTab => {
    const t = title.toLowerCase();
    if (t.includes("project") || t.includes("design")) return "project_design";
    if (t.includes("sourcing") || t.includes("component")) return "component_sourcing";
    if (t.includes("equipment") || t.includes("supply")) return "equipment_supply";
    return "fabrication";
  };

  const scrollToOnlineQuote = (service: PcbServiceTab = quoteTab) => {
    navigate({ to: "/quote", search: { service } });
  };

  // Every service card opens the PCB Fabrication & Assembly quote page.
  const handleServiceCardClick = (_cardTitle: string) => {
    scrollToOnlineQuote("fabrication");
  };

  const scrollCalculator = () => scrollToOnlineQuote("fabrication");
  const page = resolvePcbPage(settings);
  const contactEmail = contactEmailFromSettings(settings);
  const contactPhone = contactPhoneFromSettings(settings) || DEFAULT_RECEIPT_DETAILS.phone;
  const officeAddress = officeAddressFromSettings(settings);
  const mapsUrl = officeMapsUrlFromSettings(settings);

  // Dynamic user submitted reviews
  const { data: dbReviews } = useQuery({
    queryKey: ["reviews", "pcb-services"],
    queryFn: () => fetchProductReviews("pcb-services"),
  });

  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [reviewName, setReviewName] = useState(
    user?.user_metadata?.full_name || user?.email?.split("@")[0] || "",
  );
  const [reviewRole, setReviewRole] = useState("");
  const [reviewProject, setReviewProject] = useState("");
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewBody, setReviewBody] = useState("");
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  const allReviews = useMemo(() => {
    // One card per person: "Dr. Usman Tariq (NUST)" and "Dr. Usman Tariq" are the same reviewer.
    const personKey = (name: string) =>
      name
        .toLowerCase()
        .replace(/\(.*?\)/g, " ")
        .replace(/\b(dr|engr|eng|mr|mrs|ms|prof)\.?\s+/g, " ")
        .replace(/[^a-z]+/g, " ")
        .trim();
    const seen = new Set<string>();
    const list = page.reviews.filter((item) => {
      const key = personKey(item.name);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    if (dbReviews && Array.isArray(dbReviews)) {
      for (const r of dbReviews) {
        const key = personKey(r.customer_name);
        const already = seen.has(key);
        seen.add(key);
        if (!already) {
          let role = "Verified Client · Pakistan";
          let project = "Custom PCB / SMT Order";
          let comment = r.body;
          const match = r.body.match(/^\[(.*?)\]\s*(.*)$/s);
          if (match) {
            const meta = match[1].split("·").map((s) => s.trim());
            if (meta[0]) role = meta[0];
            if (meta[1]) project = meta[1];
            comment = match[2];
          }
          list.unshift({
            name: r.customer_name,
            role,
            project,
            comment,
            rating: r.rating,
            date: "Recent",
            verified: r.verified !== false,
          });
        }
      }
    }
    return list;
  }, [page.reviews, dbReviews]);

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!reviewName.trim() || !reviewBody.trim()) {
      toast.error("Please provide your name and review");
      return;
    }
    setReviewSubmitting(true);
    try {
      const combinedBody =
        reviewRole.trim() || reviewProject.trim()
          ? `[${[reviewRole.trim(), reviewProject.trim()].filter(Boolean).join(" · ")}] ${reviewBody.trim()}`
          : reviewBody.trim();

      await submitProductReview({
        product_id: "pcb-services",
        customer_name: reviewName.trim(),
        rating: reviewRating,
        body: combinedBody,
        user_id: user?.id || null,
      });

      toast.success("Review submitted! Thank you for your feedback.");
      setReviewBody("");
      setReviewRole("");
      setReviewProject("");
      setReviewRating(5);
      setReviewModalOpen(false);
      await qc.invalidateQueries({ queryKey: ["reviews", "pcb-services"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not submit review");
    } finally {
      setReviewSubmitting(false);
    }
  };

  const scrollQuote = () => navigate({ to: "/quote", search: { service: "fabrication" } });

  const scrollServices = () => {
    document.getElementById("services")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const scrollReviews = () => {
    document.getElementById("reviews")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div id="page-home" className="page active page-pcb bg-white">
      <section id="home" className="hero relative overflow-hidden bg-[#0B192C] text-white">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(900px_420px_at_85%_-10%,rgba(255,122,0,0.14),transparent_55%),radial-gradient(700px_360px_at_0%_100%,rgba(0,163,224,0.12),transparent_50%)]" />

        <div className="relative z-10 mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:py-16">
          <SmartZoneLogo size="md" dark showTagline className="mb-4 sm:mb-5" />
          <div className="flex flex-wrap items-center gap-2.5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#FF7A00] sm:text-xs sm:tracking-[0.18em]">
              {page.hero_eyebrow}
            </p>
            <button
              type="button"
              onClick={scrollReviews}
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-0.5 text-[11px] font-semibold text-amber-300 transition hover:bg-amber-400/20"
            >
              <div className="flex">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="h-3 w-3 fill-amber-400 text-amber-400" />
                ))}
              </div>
              <span className="font-bold text-white">4.9/5</span>
              <span className="text-slate-300">· {allReviews.length}+ Reviews</span>
            </button>
          </div>
          <h1 className="mt-3 max-w-3xl text-3xl font-extrabold leading-[1.15] tracking-tight sm:mt-4 sm:text-4xl lg:text-5xl">
            {page.hero_title}
            <span className="mt-1 block text-[#00A3E0]">{page.hero_subtitle}</span>
          </h1>
          <p className="sz-aeo-answer mt-4 max-w-2xl text-sm leading-relaxed text-slate-300 sm:mt-5 sm:text-base lg:text-lg">
            {page.hero_body}
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:flex-wrap">
            <Button
              size="lg"
              className="min-h-[48px] w-full bg-[#FF7A00] px-6 text-white hover:bg-[#E56E00] sm:w-auto"
              onClick={scrollQuote}
            >
              Get a quote <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="min-h-[48px] w-full border-[#00A3E0]/40 bg-[#00A3E0]/15 px-6 font-semibold text-[#00A3E0] hover:bg-[#00A3E0]/25 hover:text-white sm:w-auto"
              onClick={scrollCalculator}
            >
              <Cpu className="mr-2 h-4 w-4" /> Instant Cost Calculator
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="min-h-[48px] w-full border-white/25 bg-white/5 px-6 text-white hover:bg-white/10 hover:text-white sm:w-auto"
              onClick={scrollServices}
            >
              View services
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="min-h-[48px] w-full border-amber-400/35 bg-amber-400/10 px-6 text-amber-200 hover:bg-amber-400/20 hover:text-white sm:w-auto"
              onClick={scrollReviews}
            >
              <Star className="mr-2 h-4 w-4 fill-amber-400 text-amber-400" />
              Client reviews ({allReviews.length})
            </Button>
          </div>
          <div className="mt-8 flex flex-wrap gap-2 sm:mt-10">
            {page.hero_chips.map((title, index) => {
              const Icon = CHIP_ICONS[index % CHIP_ICONS.length];
              const chipTab =
                page.services[index] != null
                  ? getServiceTab(page.services[index].title)
                  : (
                      [
                        "project_design",
                        "fabrication",
                        "component_sourcing",
                        "equipment_supply",
                      ] as const
                    )[index % 4];
              return (
                <button
                  key={`${title}-${index}`}
                  type="button"
                  onClick={() => scrollToOnlineQuote(chipTab)}
                  className="inline-flex max-w-full items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-2 text-left text-[11px] font-semibold text-slate-200 transition hover:border-[#FF7A00]/40 hover:bg-[#FF7A00]/10 sm:px-3.5 sm:text-xs"
                >
                  <Icon className="h-3.5 w-3.5 shrink-0 text-[#FF7A00]" />
                  <span className="truncate">{title}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section id="services" className="scroll-mt-24 bg-[#F5F8FC] py-10 sm:py-14 lg:py-16">
        <PageContainer className="py-0 sm:py-0">
          <h2 className="relative mb-8 inline-block text-2xl font-semibold tracking-tight text-[#0B192C] sm:mb-10 sm:text-3xl lg:text-[2.4rem]">
            {page.services_title}
            <span className="absolute -bottom-2.5 left-0 h-1 w-[70%] rounded bg-gradient-to-r from-[#0052B4] to-[#00A3E0]" />
          </h2>

          <div className="card-grid mt-6 grid grid-cols-1 gap-6 sm:gap-8 md:grid-cols-2">
            {page.services.map((card, index) => {
              const Icon = SERVICE_ICONS[index % SERVICE_ICONS.length];
              const cardTab = getServiceTab(card.title);

              const ctaByTab: Record<
                PcbServiceTab,
                { corner: string; note: string; button: string }
              > = {
                fabrication: {
                  corner: "Online Calculator",
                  note: "Instant Online Pricing",
                  button: "Configure & Quote",
                },
                project_design: {
                  corner: "Engineer review",
                  note: "Custom quote in 24h",
                  button: "Request design quote",
                },
                component_sourcing: {
                  corner: "Upload BOM",
                  note: "Quote within 24h",
                  button: "Request BOM quote",
                },
                equipment_supply: {
                  corner: "Quote request",
                  note: "Supplied & installed",
                  button: "Request equipment quote",
                },
              };
              const cta = ctaByTab[cardTab] ?? ctaByTab.fabrication;

              const serviceBadges: Record<string, string> = {
                project_design: "Hardware R&D",
                fabrication: "Turnkey SMT & Fab",
                component_sourcing: "Original BOM Supply",
                equipment_supply: "Production & Lab Tools",
              };

              return (
                <article
                  key={`${card.title}-${index}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleServiceCardClick(card.title)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleServiceCardClick(card.title);
                    }
                  }}
                  className={cn(
                    "service-card group relative flex cursor-pointer flex-col rounded-[32px_16px] border border-[#E7EDF6] bg-white transition-all duration-300 hover:-translate-y-1.5 hover:border-[#0052B4]/40 hover:shadow-[0_24px_50px_-8px_rgba(0,82,180,0.18)] sm:px-7 sm:py-8 px-5 py-7 shadow-[0_12px_30px_-6px_rgba(179,199,221,0.35)]",
                    CARD_ACCENT[card.accent],
                  )}
                >
                  <div className="flex items-center justify-between mb-4">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-[#0052B4] uppercase tracking-wider border border-blue-100">
                      <Sparkles className="h-3 w-3 text-[#FF7A00]" />
                      {serviceBadges[cardTab] || "Electronic Engineering"}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-400 group-hover:text-[#0052B4] transition flex items-center gap-1">
                      {cta.corner}
                      <ArrowRight className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-1" />
                    </span>
                  </div>

                  <div className="img-placeholder relative mb-5 h-44 w-full overflow-hidden rounded-2xl border border-slate-100 bg-slate-900 sm:h-[210px]">
                    {card.image ? (
                      <PcbServiceCardImage
                        src={card.image}
                        alt={`${card.title} – SmartZone PCB services Pakistan`}
                      />
                    ) : null}
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent opacity-60 group-hover:opacity-40 transition-opacity" />
                    <div className="absolute bottom-3 left-3 flex h-10 w-10 items-center justify-center rounded-xl bg-white/90 text-[#FF7A00] shadow-sm backdrop-blur-xs">
                      <Icon className="h-6 w-6" strokeWidth={1.75} />
                    </div>
                  </div>

                  <h3 className="mb-2 text-xl font-bold text-[#0B192C] sm:text-2xl transition-colors group-hover:text-[#0052B4]">
                    {card.title}
                  </h3>
                  <p className="mb-5 flex-1 text-sm leading-relaxed text-[#2D3F5E] sm:text-base">
                    {card.desc}
                  </p>

                  <div className="feature-tags flex flex-wrap gap-2 mb-6">
                    {card.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-[#EEF4FA] px-3.5 py-1 text-xs font-semibold text-[#1F3A60] border border-slate-200/60"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4">
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider group-hover:text-[#0052B4] transition">
                      {cta.note}
                    </span>
                    <span className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#0052B4] to-[#00A3E0] px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-sm transition-all group-hover:shadow-md group-hover:scale-[1.02]">
                      {cta.button}
                      <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        </PageContainer>
      </section>

      <section id="design-services" className="scroll-mt-24 bg-[#F5F8FC] pb-10 sm:pb-14 lg:pb-16">
        <PageContainer className="py-0 sm:py-0">
          <h2 className="relative mb-3 inline-block text-2xl font-semibold tracking-tight text-[#0B192C] sm:text-3xl">
            PCB Design &amp; Engineering Services
            <span className="absolute -bottom-2.5 left-0 h-1 w-[70%] rounded bg-gradient-to-r from-[#0052B4] to-[#00A3E0]" />
          </h2>
          <p className="mt-5 max-w-3xl text-sm leading-relaxed text-[#2D3F5E] sm:text-base">
            Software-based schematic and PCB layout from single-layer to multilayer boards — with
            DRC/ERC-checked Gerber, BOM and pick-and-place files ready for any factory. Already have
            files? Use the PCB Fabrication &amp; Assembly quote above.
          </p>
          <PcbDesignServiceCards className="mt-6" />
        </PageContainer>
      </section>

      <section className="bg-[#F5F8FC] pb-10 sm:pb-14 lg:pb-16">
        <PageContainer className="py-0 sm:py-0">
          <div className="design-flow rounded-[40px_16px] bg-[#0B2545] px-5 py-10 text-white sm:rounded-[64px_24px] sm:px-10 sm:py-12 lg:px-12">
            <h2 className="section-title relative mb-10 inline-block text-2xl font-semibold sm:mb-12 sm:text-3xl lg:text-[2.4rem]">
              {page.flow_title}
              <span className="absolute -bottom-2.5 left-0 h-1 w-[70%] rounded bg-[#FFCD7E]" />
            </h2>
            <div className="flow-steps flex flex-wrap justify-center gap-x-10 gap-y-8 sm:gap-x-16 sm:gap-y-10">
              {page.flow.map(({ title, desc }, i) => (
                <div
                  key={`${title}-${i}`}
                  className="step flex max-w-[180px] flex-col items-center text-center"
                >
                  <div className="num mb-4 flex h-[60px] w-[60px] items-center justify-center rounded-[30px_10px] bg-[#FFCD7E] text-2xl font-bold text-[#0B2545]">
                    {i + 1}
                  </div>
                  <h3 className="text-base font-semibold sm:text-lg">{title}</h3>
                  <p className="mt-2 text-sm leading-snug text-slate-300">{desc}</p>
                </div>
              ))}
            </div>
          </div>
        </PageContainer>
      </section>

      <section
        id="reviews"
        className="scroll-mt-24 relative overflow-hidden bg-[#071322] py-14 text-white sm:py-20"
      >
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_75%_55%_at_50%_0%,rgba(0,163,224,0.15),transparent_70%),radial-gradient(ellipse_55%_45%_at_80%_100%,rgba(255,122,0,0.08),transparent_60%)]" />

        <PageContainer className="relative z-10 py-0 sm:py-0">
          <div className="mb-10 flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#00A3E0]/30 bg-[#00A3E0]/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-[#00A3E0]">
                <Sparkles className="h-3.5 w-3.5" />
                Verified Engineering Feedback
              </div>
              <h2 className="relative mt-3 inline-block text-2xl font-bold tracking-tight text-white sm:text-3xl lg:text-4xl">
                {page.reviews_title}
                <span className="absolute -bottom-2.5 left-0 h-1 w-24 rounded bg-gradient-to-r from-[#FF7A00] to-[#00A3E0]" />
              </h2>
              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
                Trusted by hardware developers, IoT startups, university robotics labs, and OEM
                manufacturers across Islamabad, Lahore, Karachi, and nationwide.
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-3">
              <Dialog open={reviewModalOpen} onOpenChange={setReviewModalOpen}>
                <DialogTrigger asChild>
                  <Button
                    size="lg"
                    className="min-h-[46px] border border-[#00A3E0]/40 bg-[#0052B4] px-5 font-semibold text-white shadow-[0_0_24px_rgba(0,163,224,0.3)] transition duration-200 hover:bg-[#003E8A]"
                  >
                    <MessageSquarePlus className="mr-2 h-4 w-4" />
                    Write a review
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-[92vw] border-slate-700 bg-[#0B192C] text-white sm:max-w-[500px]">
                  <DialogHeader>
                    <DialogTitle className="text-xl font-bold text-white">
                      Review SmartZone PCB Services
                    </DialogTitle>
                    <DialogDescription className="text-slate-300">
                      Share your experience with our schematic design, PCB fabrication, or turnkey
                      SMT assembly.
                    </DialogDescription>
                  </DialogHeader>

                  <form onSubmit={handleReviewSubmit} className="mt-2 space-y-4">
                    <div>
                      <Label className="text-xs font-medium text-slate-300">Your name *</Label>
                      <Input
                        required
                        value={reviewName}
                        onChange={(e) => setReviewName(e.target.value)}
                        placeholder="e.g. Engr. Asim Riaz"
                        className="mt-1 h-10 border-white/20 bg-white/5 text-white placeholder:text-slate-500"
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <Label className="text-xs font-medium text-slate-300">
                          Organization / City
                        </Label>
                        <Input
                          value={reviewRole}
                          onChange={(e) => setReviewRole(e.target.value)}
                          placeholder="e.g. IoT Dynamics, Lahore"
                          className="mt-1 h-10 border-white/20 bg-white/5 text-white placeholder:text-slate-500"
                        />
                      </div>
                      <div>
                        <Label className="text-xs font-medium text-slate-300">
                          Project / Board Type
                        </Label>
                        <Input
                          value={reviewProject}
                          onChange={(e) => setReviewProject(e.target.value)}
                          placeholder="e.g. 4-Layer Controller"
                          className="mt-1 h-10 border-white/20 bg-white/5 text-white placeholder:text-slate-500"
                        />
                      </div>
                    </div>

                    <div>
                      <Label className="text-xs font-medium text-slate-300">Rating *</Label>
                      <div className="mt-1.5 flex items-center gap-1.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setReviewRating(star)}
                            className="p-1 transition hover:scale-110"
                          >
                            <Star
                              className={cn(
                                "h-6 w-6 transition",
                                star <= reviewRating
                                  ? "fill-amber-400 text-amber-400"
                                  : "text-slate-600 hover:text-amber-300",
                              )}
                            />
                          </button>
                        ))}
                        <span className="ml-2 text-sm font-semibold text-amber-300">
                          {reviewRating} / 5 Stars
                        </span>
                      </div>
                    </div>

                    <div>
                      <Label className="text-xs font-medium text-slate-300">Your review *</Label>
                      <Textarea
                        required
                        rows={4}
                        value={reviewBody}
                        onChange={(e) => setReviewBody(e.target.value)}
                        placeholder="Tell us about the PCB quality, delivery timeline, component soldering, or engineering support..."
                        className="mt-1 border-white/20 bg-white/5 text-white placeholder:text-slate-500"
                      />
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => setReviewModalOpen(false)}
                        className="text-slate-300 hover:bg-white/10 hover:text-white"
                      >
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        disabled={reviewSubmitting}
                        className="bg-[#FF7A00] font-semibold text-white hover:bg-[#E56E00]"
                      >
                        {reviewSubmitting ? "Submitting…" : "Submit Review"}
                      </Button>
                    </div>
                  </form>
                </DialogContent>
              </Dialog>
            </div>
          </div>

          <div className="mb-10 grid grid-cols-2 gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5 backdrop-blur-sm sm:grid-cols-4 sm:p-6">
            <div className="border-r border-white/10 pr-4 last:border-r-0">
              <div className="flex items-center gap-1.5 text-2xl font-extrabold text-amber-400 sm:text-3xl">
                4.9 <Star className="h-5 w-5 fill-amber-400" />
              </div>
              <p className="mt-1 text-xs text-slate-400">Average Client Rating</p>
            </div>
            <div className="border-r border-white/10 pr-4 last:border-r-0">
              <div className="text-2xl font-extrabold text-white sm:text-3xl">500+</div>
              <p className="mt-1 text-xs text-slate-400">Boards Fabricated & Tested</p>
            </div>
            <div className="border-r border-white/10 pr-4 last:border-r-0">
              <div className="text-2xl font-extrabold text-[#00A3E0] sm:text-3xl">100%</div>
              <p className="mt-1 text-xs text-slate-400">Pre-Production DFM Check</p>
            </div>
            <div>
              <div className="text-2xl font-extrabold text-emerald-400 sm:text-3xl">7–10d</div>
              <p className="mt-1 text-xs text-slate-400">Turnkey Delivery in PK</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            {allReviews.map((rev, index) => (
              <div
                key={`${rev.name}-${index}`}
                className="group relative flex flex-col justify-between rounded-[28px_14px] border border-white/10 bg-[#0E1E34]/85 p-6 shadow-[0_16px_30px_rgba(0,0,0,0.25)] backdrop-blur-sm transition duration-300 hover:-translate-y-1 hover:border-[#00A3E0]/45 hover:shadow-[0_20px_40px_rgba(0,163,224,0.18)] sm:p-7"
              >
                <div>
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <div className="flex text-amber-400">
                      {[...Array(5)].map((_, i) => (
                        <Star
                          key={i}
                          className={cn(
                            "h-4 w-4",
                            i < (rev.rating || 5)
                              ? "fill-amber-400 text-amber-400"
                              : "text-slate-600",
                          )}
                        />
                      ))}
                    </div>
                    {rev.verified !== false && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-400">
                        <BadgeCheck className="h-3.5 w-3.5" />
                        Verified Client
                      </span>
                    )}
                  </div>

                  {rev.project && (
                    <div className="mb-3">
                      <span className="inline-block rounded-md border border-[#00A3E0]/30 bg-[#00A3E0]/15 px-2.5 py-1 text-xs font-semibold text-[#66D4FF]">
                        {rev.project}
                      </span>
                    </div>
                  )}

                  <p className="text-sm leading-relaxed text-slate-200 sm:text-base">
                    "{rev.comment}"
                  </p>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0052B4] to-[#00A3E0] text-sm font-bold text-white shadow">
                      {rev.name
                        .split(" ")
                        .map((n) => n[0])
                        .filter(Boolean)
                        .slice(0, 2)
                        .join("") || "U"}
                    </div>
                    <div>
                      <h4 className="text-sm font-semibold text-white">{rev.name}</h4>
                      <p className="text-xs text-slate-400">{rev.role}</p>
                    </div>
                  </div>
                  {rev.date && <span className="text-xs text-slate-500">{rev.date}</span>}
                </div>
              </div>
            ))}
          </div>
        </PageContainer>
      </section>

      <section className="bg-white py-10 sm:py-14" aria-labelledby="pcb-faq-heading">
        <PageContainer className="py-0 sm:py-0">
          <h2 id="pcb-faq-heading" className="text-2xl font-bold text-slate-900 sm:text-3xl">
            PCB fabrication and assembly FAQs
          </h2>
          <dl className="sz-aeo-faq mt-4 max-w-3xl divide-y divide-slate-200">
            {PCB_FAQ.map(({ q, a }) => (
              <div key={q} className="py-4">
                <dt className="font-semibold text-slate-900">{q}</dt>
                <dd className="mt-1 leading-relaxed text-slate-600">{a}</dd>
              </div>
            ))}
          </dl>
        </PageContainer>
      </section>

      <section id="contact" className="scroll-mt-24 bg-[#F5F8FC] py-10 sm:py-14">
        <PageContainer className="py-0 sm:py-0">
          <div className="flex flex-col gap-6 rounded-[32px_16px] bg-gradient-to-r from-[#0B2545] to-[#0052B4] px-6 py-8 text-white shadow-[0_20px_30px_rgba(11,37,69,0.25)] sm:rounded-[48px_24px] sm:px-10 sm:py-10 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-bold sm:text-3xl">Have a board to build?</h2>
              <p className="mt-2 text-sm leading-relaxed text-blue-100 sm:text-base">
                {page.contact_blurb}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button
                type="button"
                size="lg"
                onClick={scrollCalculator}
                className="min-h-[46px] bg-[#FF7A00] font-semibold text-white hover:bg-[#E56E00]"
              >
                Get instant quote
              </Button>
              {contactPhone ? (
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="min-h-[46px] border-white/40 bg-white/10 font-semibold text-white hover:bg-white/20 hover:text-white"
                >
                  <a
                    href={`https://wa.me/${contactPhone.replace(/[^0-9]/g, "").replace(/^0/, "92")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Phone className="mr-2 h-4 w-4" /> WhatsApp an engineer
                  </a>
                </Button>
              ) : null}
              <Button
                asChild
                size="lg"
                variant="outline"
                className="min-h-[46px] border-white/40 bg-white/10 font-semibold text-white hover:bg-white/20 hover:text-white"
              >
                <a
                  href={`mailto:${contactEmail}?subject=${encodeURIComponent("PCB project enquiry")}`}
                >
                  <Mail className="mr-2 h-4 w-4" /> Email files
                </a>
              </Button>
            </div>
          </div>
        </PageContainer>
      </section>
    </div>
  );
}
