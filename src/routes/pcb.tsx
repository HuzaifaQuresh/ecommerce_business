import { PcbInstantCalculator, type PcbSpecs, type ActiveTabType } from "@/components/pcb/PcbInstantCalculator";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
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
  FileArchive,
  FlaskConical,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquarePlus,
  PackageSearch,
  PenTool,
  Phone,
  Settings2,
  Sparkles,
  Star,
  Upload,
  X,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PageContainer } from "@/components/site/PageLayout";
import { SmartZoneLogo } from "@/components/site/SmartZoneLogo";
import { submitInboxLead } from "@/api/inbox";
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
import { toWhatsAppDigits } from "@/lib/whatsapp";
import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

const PCB_TITLE = "PCB Design & Assembly Pakistan | SmartZone";
const PCB_DESCRIPTION =
  "SmartZone PCB services — schematic design, PCB layout, fabrication, SMT assembly, and component sourcing in Pakistan. Upload Gerbers and request a quote on smartzone.pk.";

const PCB_FAQ = [
  {
    q: "What PCB services does SmartZone offer in Pakistan?",
    a: "Schematic capture, component selection, PCB layout, DFM review, fabrication, SMT assembly, component sourcing, and production equipment supply.",
  },
  {
    q: "Can I upload Gerber or BOM files for a quote?",
    a: "Yes. On smartzone.pk/pcb upload a ZIP or RAR (max 50MB) with Gerbers, BOM, pick & place, or equipment lists with your quote request.",
  },
  {
    q: "Where is SmartZone based?",
    a: "SmartZone operates from Blue Area, Islamabad, and serves PCB and electronics projects nationwide across Pakistan.",
  },
] as const;

export const Route = createFileRoute("/pcb")({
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
            cssSelectors: [".sz-aeo-answer", "h1"],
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

const QUOTE_SERVICES = [
  "Project Design (Schematic + PCB)",
  "PCB Fabrication & Assembly",
  "Component Sourcing",
  "Equipment Supply",
  "Full Turnkey (Design + Fab + Assembly + Sourcing)",
] as const;

const EMPTY = {
  name: "",
  email: "",
  phone: "",
  service: "",
  quantity: "",
  message: "",
};

type UploadedFile = { url: string; fileName: string; size: number };

function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

async function uploadPcbFile(file: File): Promise<UploadedFile> {
  const fd = new FormData();
  fd.append("file", file);
  const res = await fetch("/api/pcb-upload", {
    method: "POST",
    body: fd,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || "Upload failed. Try again or email Gerbers after submitting.");
  }
  return {
    url: data.url,
    fileName: data.fileName || file.name,
    size: data.size || file.size,
  };
}

function QuoteForm({ initialSpecs }: { initialSpecs?: PcbSpecs | null }) {
  const { data: settings } = useSiteSettings();

  const contactEmail = contactEmailFromSettings(settings);
  const fileRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState(EMPTY);
  const [attachment, setAttachment] = useState<UploadedFile | null>(null);
  const [uploading, setUploading] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (initialSpecs) {
      let specSummary = `PCB Manufacturing & Assembly Specs:
` +
        `- Dimensions: ${initialSpecs.length} x ${initialSpecs.width} mm
` +
        `- Layers: ${initialSpecs.layers} Layer(s) (${initialSpecs.baseMaterial || "FR-4"})
` +
        `- Quantity: ${initialSpecs.quantity} pcs
` +
        `- Solder Mask: ${initialSpecs.solderMask}
` +
        `- Surface Finish: ${initialSpecs.surfaceFinish}
` +
        `- Copper: ${initialSpecs.copperWeight || "1 oz"} | Thickness: ${initialSpecs.thickness || "1.6mm"}
`;

      if (initialSpecs.assemblyEnabled) {
        specSummary += `- PCBA: YES (${initialSpecs.pcbaType}, ${initialSpecs.assemblySide}, ${initialSpecs.pcbaQty} boards)
`;
        if (initialSpecs.bomFile) specSummary += `- BOM File: ${initialSpecs.bomFile.name}
`;
        if (initialSpecs.cplFile) specSummary += `- CPL File: ${initialSpecs.cplFile.name}
`;
      }
      if (initialSpecs.stencilEnabled) {
        specSummary += `- Stencil: YES (${initialSpecs.stencilType}, ${initialSpecs.stencilSide})
`;
      }
      specSummary += `- Estimated Total: Rs. ${(initialSpecs.totalPkr || 0).toLocaleString()} PKR

`;

      setForm((prev) => ({
        ...prev,
        service: initialSpecs.assemblyEnabled ? "PCB Fabrication & Assembly" : "PCB Fabrication",
        quantity: `${initialSpecs.quantity} pcs (${initialSpecs.length}x${initialSpecs.width}mm, ${initialSpecs.layers}L)`,
        message:
          specSummary +
          (prev.message && !prev.message.startsWith("PCB Manufacturing") ? prev.message : "Gerber/BOM/CPL files attached for pre-production DFM check."),
      }));

      if (initialSpecs.gerberFile) {
        setAttachment({
          url: initialSpecs.gerberFile.url,
          fileName: initialSpecs.gerberFile.name,
          size: initialSpecs.gerberFile.size,
        });
      }
    }
  }, [initialSpecs]);

  const onPickFile = async (file: File | null) => {
    if (!file) return;
    if (!/\.(zip|rar)$/i.test(file.name)) {
      toast.error("Only .ZIP or .RAR files are accepted");
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      toast.error("File must be 50MB or smaller");
      return;
    }
    setUploading(true);
    try {
      const uploaded = await uploadPcbFile(file);
      setAttachment(uploaded);
      toast.success("File uploaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
      setAttachment(null);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.email.includes("@") || !form.service) {
      toast.error("Name, email, and service are required");
      return;
    }
    if (!form.phone.trim()) {
      toast.error("Phone / WhatsApp is required");
      return;
    }
    if (!form.message.trim()) {
      toast.error("Add project details, BOM notes, or file summary");
      return;
    }
    if (!confirmed) {
      toast.error("Confirm that the information and files are accurate");
      return;
    }
    setBusy(true);
    try {
      const qty = form.quantity.trim();
      await submitInboxLead({
        data: {
          source: "pcb_quote",
          name: form.name.trim(),
          email: form.email.trim(),
          subject: `PCB quote — ${form.service}`,
          message: [
            qty ? `Quantity / volume: ${qty}` : "",
            form.message.trim(),
            attachment
              ? `Attachment: ${attachment.fileName} (${formatBytes(attachment.size)})\n${attachment.url}`
              : "Attachment: none (will follow by email if needed)",
          ]
            .filter(Boolean)
            .join("\n\n"),
          phone: form.phone.trim(),
          solution: form.service,
        },
      });
      setDone(true);
    } catch (err) {
      toast.error(
        err instanceof Error && err.message
          ? err.message
          : `Could not submit. Email ${contactEmail} or use WhatsApp.`,
      );
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center">
        <CheckCircle2 className="mb-4 h-14 w-14 text-emerald-600" />
        <h3 className="text-xl font-bold text-[#0B192C]">Quote request received</h3>
        <p className="mt-2 max-w-sm text-sm text-muted-foreground">
          We will contact <strong className="text-foreground">{form.email}</strong>
          {form.phone ? ` / ${form.phone}` : ""} within one business day.
        </p>
        <Button
          className="mt-6 min-h-[44px] bg-[#FF7A00] hover:bg-[#E56E00]"
          onClick={() => {
            setDone(false);
            setForm(EMPTY);
            setAttachment(null);
            setConfirmed(false);
          }}
        >
          Send another request
        </Button>
      </div>
    );
  }

  return (
    <form className="space-y-3.5" onSubmit={(e) => void handleSubmit(e)}>
      <h3 className="mb-2 text-xl font-semibold text-[#0B192C] sm:text-2xl">Request a Quote</h3>
      <Input
        id="pcb-name"
        className="min-h-[48px] rounded-xl border-[#D5E2EF] bg-white"
        placeholder="Full Name *"
        value={form.name}
        onChange={(e) => setForm({ ...form, name: e.target.value })}
        required
      />
      <Input
        id="pcb-email"
        type="email"
        className="min-h-[48px] rounded-xl border-[#D5E2EF] bg-white"
        placeholder="Email Address *"
        value={form.email}
        onChange={(e) => setForm({ ...form, email: e.target.value })}
        required
      />
      <Input
        id="pcb-phone"
        type="tel"
        className="min-h-[48px] rounded-xl border-[#D5E2EF] bg-white"
        placeholder="Phone / WhatsApp *"
        value={form.phone}
        onChange={(e) => setForm({ ...form, phone: e.target.value })}
        required
      />
      <Select value={form.service} onValueChange={(v) => setForm({ ...form, service: v })}>
        <SelectTrigger className="min-h-[48px] w-full rounded-xl border-[#D5E2EF] bg-white">
          <SelectValue placeholder="Select Service Needed *" />
        </SelectTrigger>
        <SelectContent>
          {QUOTE_SERVICES.map((s) => (
            <SelectItem key={s} value={s}>
              {s}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Input
        id="pcb-qty"
        className="min-h-[48px] rounded-xl border-[#D5E2EF] bg-white"
        placeholder="Quantity / Volume (if applicable)"
        value={form.quantity}
        onChange={(e) => setForm({ ...form, quantity: e.target.value })}
      />
      <Textarea
        id="pcb-msg"
        className="min-h-24 rounded-xl border-[#D5E2EF] bg-white"
        placeholder="Project Details / BOM requirements / Equipment specs *"
        value={form.message}
        onChange={(e) => setForm({ ...form, message: e.target.value })}
        required
      />

      <div
        className={cn(
          "file-upload-box rounded-[24px_12px] border-2 border-dashed px-4 py-6 text-center transition",
          attachment
            ? "border-emerald-300 bg-emerald-50/70"
            : "border-[#C5D6E8] bg-white hover:border-[#FF7A00]/50",
        )}
      >
        <input
          ref={fileRef}
          type="file"
          accept=".zip,.rar,application/zip,application/x-rar-compressed,application/vnd.rar"
          className="sr-only"
          onChange={(e) => void onPickFile(e.target.files?.[0] ?? null)}
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileRef.current?.click()}
          className="w-full"
        >
          {uploading ? (
            <p className="text-sm font-medium text-slate-600">Uploading…</p>
          ) : attachment ? (
            <div className="flex flex-col items-center gap-1">
              <FileArchive className="h-8 w-8 text-emerald-600" />
              <p className="text-sm font-semibold text-[#0B192C]">{attachment.fileName}</p>
              <p className="text-xs text-[#666]">{formatBytes(attachment.size)}</p>
              <span
                role="button"
                tabIndex={0}
                className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:underline"
                onClick={(e) => {
                  e.stopPropagation();
                  setAttachment(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    e.stopPropagation();
                    setAttachment(null);
                  }
                }}
              >
                <X className="h-3 w-3" /> Remove
              </span>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1">
              <FileArchive className="mb-1 h-8 w-8 text-[#0052B4]" />
              <p className="text-sm font-semibold text-[#0B192C]">Upload Files (.ZIP or .RAR)</p>
              <p className="max-w-xs text-[0.9rem] leading-relaxed text-[#666]">
                Gerber files, BOM, pick &amp; place, or equipment requirement list. Max 50MB.
              </p>
            </div>
          )}
        </button>
      </div>

      <label className="flex items-center gap-2 text-sm text-[#2D3F5E]">
        <input
          type="checkbox"
          className="h-4 w-4 rounded border-slate-300"
          checked={confirmed}
          onChange={(e) => setConfirmed(e.target.checked)}
        />
        <span>I confirm the information and files are accurate for quotation</span>
      </label>

      <Button
        type="submit"
        disabled={busy || uploading}
        className="min-h-[50px] w-full rounded-xl bg-[#FF7A00] text-base font-semibold text-white hover:bg-[#E56E00]"
      >
        <Upload className="mr-2 h-4 w-4" />
        {busy ? "Submitting…" : "Submit for Quotation"}
      </Button>
      <p className="flex items-center justify-center gap-1.5 pt-1 text-center text-[0.9rem] text-[#666]">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
        Confidential files — accessible only by our engineering team
      </p>
    </form>
  );
}

function PcbPage() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { data: settings } = useSiteSettings();
  const [selectedSpecs, setSelectedSpecs] = useState<PcbSpecs | null>(null);
  const [activeServiceTab, setActiveServiceTab] = useState<ActiveTabType>("fabrication");
  const [isQuotePanelOpen, setIsQuotePanelOpen] = useState(true);

  const getServiceTab = (title: string): ActiveTabType => {
    const t = title.toLowerCase();
    if (t.includes("project") || t.includes("design")) return "project_design";
    if (t.includes("sourcing") || t.includes("component")) return "component_sourcing";
    if (t.includes("equipment") || t.includes("supply")) return "equipment_supply";
    return "fabrication";
  };

  const handleServiceCardClick = (cardTitle: string) => {
    const targetTab = getServiceTab(cardTitle);
    setActiveServiceTab(targetTab);
    setIsQuotePanelOpen(true);
    setTimeout(() => {
      const el = document.getElementById("quote-calculator-container");
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 50);
  };

  const handleApplySpecs = (specs: PcbSpecs) => {
    setSelectedSpecs(specs);
    toast.success("Specifications applied to quote form below!");
    setTimeout(() => {
      document.getElementById("contact")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 100);
  };

  const scrollCalculator = () => {
    setIsQuotePanelOpen(true);
    const el = document.getElementById("quote-calculator-container") || document.getElementById("services");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };
  const scrollOnlineQuote = scrollCalculator;
  const page = resolvePcbPage(settings);
  const contactEmail = contactEmailFromSettings(settings);
  const contactPhone =
    contactPhoneFromSettings(settings) || DEFAULT_RECEIPT_DETAILS.phone;
  const officeAddress = officeAddressFromSettings(settings);
  const mapsUrl = officeMapsUrlFromSettings(settings);
  const waDigits = contactPhone ? toWhatsAppDigits(contactPhone) : "";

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
    const list = [...page.reviews];
    if (dbReviews && Array.isArray(dbReviews)) {
      for (const r of dbReviews) {
        const already = list.some(
          (item) => item.name.toLowerCase() === r.customer_name.toLowerCase() && item.comment === r.body,
        );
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

  const scrollQuote = () => {
    setIsQuotePanelOpen(true);
    const el = document.getElementById("quote-calculator-container") || document.getElementById("contact");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };
  const scrollServices = () => {
    document.getElementById("services")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const scrollReviews = () => {
    document.getElementById("reviews")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div id="page-pcb" className="bg-white">
      <section
        id="home"
        className="hero relative overflow-hidden bg-[#0B192C] text-white"
      >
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
              return (
                <button
                  key={`${title}-${index}`}
                  type="button"
                  onClick={scrollQuote}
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

          <div className="card-grid mt-2 grid grid-cols-1 gap-6 sm:gap-8 md:grid-cols-2">
            {page.services.map((card, index) => {
              const Icon = SERVICE_ICONS[index % SERVICE_ICONS.length];
              const cardTab = getServiceTab(card.title);
              const isSelected = isQuotePanelOpen && activeServiceTab === cardTab;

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
                    "service-card group relative flex cursor-pointer flex-col rounded-[36px_18px] border transition-all duration-300 hover:-translate-y-1.5 sm:px-7 sm:py-8 px-5 py-7",
                    isSelected
                      ? "border-[#0052B4] ring-4 ring-[#0052B4]/30 bg-blue-50/20 shadow-[0_24px_45px_-8px_rgba(0,82,180,0.35)]"
                      : "border-[#E7EDF6] border-t-4 bg-white shadow-[0_20px_35px_-8px_rgba(179,199,221,0.4)] hover:shadow-[0_28px_40px_-8px_rgba(127,156,187,0.55)]",
                    CARD_ACCENT[card.accent],
                  )}
                >
                  {/* SELECTED BADGE */}
                  {isSelected && (
                    <div className="absolute right-5 top-5 z-10 flex items-center gap-1.5 rounded-full bg-[#0052B4] px-3.5 py-1 text-xs font-bold text-white shadow-md animate-in fade-in zoom-in-95">
                      <Check className="h-3.5 w-3.5" />
                      <span>Quotation Form Open Below ↓</span>
                    </div>
                  )}

                  <div className="img-placeholder relative mb-4 h-40 w-full overflow-hidden rounded-3xl border border-[#DDE7F0] bg-[#1E2A3A] sm:h-[200px]">
                    {card.image ? (
                      <img
                        src={card.image}
                        alt={`${card.title} – SmartZone PCB services Pakistan`}
                        className="h-full w-full object-cover object-center transition duration-300 group-hover:scale-[1.03]"
                        loading="lazy"
                      />
                    ) : null}
                  </div>
                  <div className="service-icon mb-3 text-[#FF7A00]">
                    <Icon className="h-7 w-7" strokeWidth={1.75} />
                  </div>
                  <h3 className="mb-3 text-xl font-semibold text-[#0B192C] sm:text-2xl lg:text-[1.9rem] flex items-center justify-between">
                    <span>{card.title}</span>
                  </h3>
                  <p className="mb-6 flex-1 text-sm leading-relaxed text-[#2D3F5E] sm:text-base">
                    {card.desc}
                  </p>
                  <div className="feature-tags flex flex-wrap gap-2.5">
                    {card.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-[#EEF4FA] px-4 py-1.5 text-[13px] font-medium text-[#1F3A60]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  <div
                    className={cn(
                      "mt-5 flex items-center justify-between border-t pt-3.5 text-sm font-bold transition",
                      isSelected
                        ? "border-blue-200 text-[#0052B4]"
                        : "border-slate-100 text-[#0052B4] group-hover:text-[#00A3E0]",
                    )}
                  >
                    <span className="flex items-center gap-1.5 text-xs sm:text-sm">
                      <Sparkles className="h-4 w-4 text-[#FF7A00]" />
                      {isSelected ? "Quotation Form Active Below ↓" : "Configure & Get Quote →"}
                    </span>
                    <span
                      className={cn(
                        "flex h-8 w-8 items-center justify-center rounded-full transition-all",
                        isSelected
                          ? "bg-[#0052B4] text-white shadow-xs"
                          : "bg-blue-50 text-[#0052B4] group-hover:translate-x-1",
                      )}
                    >
                      {isSelected ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ArrowRight className="h-3.5 w-3.5" />
                      )}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>



          {/* DYNAMIC QUOTE CALCULATOR DIRECTLY UNDER THE 4 SERVICE CARDS */}
          {isQuotePanelOpen && (
            <div
              id="quote-calculator-container"
              className="mt-10 scroll-mt-24 overflow-hidden rounded-3xl border-2 border-[#0052B4]/30 bg-white p-4 sm:p-7 shadow-[0_24px_60px_rgba(0,82,180,0.18)] animate-in fade-in-50 slide-in-from-top-4 duration-300"
            >
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0052B4] to-[#00A3E0] text-white shadow-sm">
                    <Sparkles className="h-5 w-5" />
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#0052B4]">
                        Interactive Online Quotation
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                        <Check className="h-3 w-3" /> Live Tool
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-[#0B192C] sm:text-2xl">
                      {activeServiceTab === "fabrication" && "Online PCB Fabrication & SMT Assembly Quote"}
                      {activeServiceTab === "project_design" && "Complete Project Design & Hardware R&D"}
                      {activeServiceTab === "component_sourcing" && "Component Sourcing & BOM Pricing"}
                      {activeServiceTab === "equipment_supply" && "Equipment Supply & Testing Tools Quote"}
                    </h3>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span>Click any card above to switch between quotes</span>
                </div>
              </div>

              <PcbInstantCalculator
                activeTab={activeServiceTab}
                onTabChange={(tab) => setActiveServiceTab(tab)}
                onApplySpecs={handleApplySpecs}
                whatsappPhone={contactPhone}
                hideTopCards={true}
              />
            </div>
          )}

          <div className="design-flow mt-10 rounded-[40px_16px] bg-[#0B2545] px-5 py-10 text-white sm:mt-12 sm:rounded-[64px_24px] sm:px-10 sm:py-12 lg:px-12">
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

      <section id="reviews" className="scroll-mt-24 relative overflow-hidden bg-[#071322] py-14 text-white sm:py-20">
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
                Trusted by hardware developers, IoT startups, university robotics labs, and OEM manufacturers across Islamabad, Lahore, Karachi, and nationwide.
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
                      Share your experience with our schematic design, PCB fabrication, or turnkey SMT assembly.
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
                        <Label className="text-xs font-medium text-slate-300">Organization / City</Label>
                        <Input
                          value={reviewRole}
                          onChange={(e) => setReviewRole(e.target.value)}
                          placeholder="e.g. IoT Dynamics, Lahore"
                          className="mt-1 h-10 border-white/20 bg-white/5 text-white placeholder:text-slate-500"
                        />
                      </div>
                      <div>
                        <Label className="text-xs font-medium text-slate-300">Project / Board Type</Label>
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

      <section id="contact" className="scroll-mt-24 bg-[#F5F8FC] pb-12 pt-8 sm:pb-16 sm:pt-12">
        <PageContainer className="py-0 sm:py-0">
          <div className="contact-section rounded-[32px_16px] bg-white px-5 py-8 shadow-[0_20px_30px_rgba(205,221,236,0.5)] sm:rounded-[48px_24px] sm:px-8 sm:py-12 lg:px-10 lg:py-14">
            <div className="contact-flex flex flex-col gap-8 lg:flex-row lg:items-start lg:gap-12">
              <div className="contact-info flex-1 space-y-4 lg:min-w-[280px]">
                <div className="company-name-lg text-xl font-bold leading-snug text-[#0B192C] sm:text-2xl">
                  SmartZone
                  <small className="mt-1 block text-sm font-medium text-[#0052B4] sm:text-base">
                    smartzone.pk · Best Tech, Best Future
                  </small>
                </div>
                <p className="text-base leading-relaxed text-[#2D3F5E] sm:text-lg">
                  {page.contact_blurb}
                </p>
                <div className="contact-details space-y-3 pt-2 text-base text-[#0B192C] sm:text-lg">
                  <p className="flex flex-wrap items-center gap-3">
                    <Mail className="h-5 w-5 shrink-0 text-[#0052B4] sm:h-6 sm:w-6" />
                    <a href={`mailto:${contactEmail}`} className="hover:text-[#00A3E0]">
                      {contactEmail}
                    </a>
                  </p>
                  {contactPhone ? (
                    <p className="flex flex-wrap items-center gap-3">
                      <Phone className="h-5 w-5 shrink-0 text-[#0052B4] sm:h-6 sm:w-6" />
                      <a href={`tel:${contactPhone.replace(/\s/g, "")}`} className="hover:text-[#00A3E0]">
                        {contactPhone}
                      </a>
                    </p>
                  ) : null}
                  {officeAddress ? (
                    <p className="flex flex-wrap items-start gap-3">
                      <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#0052B4] sm:h-6 sm:w-6" />
                      {mapsUrl ? (
                        <a
                          href={mapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:text-[#00A3E0]"
                        >
                          {officeAddress}
                        </a>
                      ) : (
                        <span>{officeAddress}</span>
                      )}
                    </p>
                  ) : null}
                </div>
                {waDigits ? (
                  <div className="social-channels flex flex-wrap gap-2 pt-1">
                    <a
                      href={`https://wa.me/${waDigits}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="social-badge inline-flex items-center gap-2 rounded-full bg-[#25D366]/15 px-4 py-2 text-sm font-semibold text-[#128C7E] transition hover:bg-[#25D366]/25"
                    >
                      <MessageCircle className="h-4 w-4" />
                      WhatsApp {contactPhone}
                    </a>
                  </div>
                ) : null}
              </div>
              <div className="quote-form w-full flex-1 rounded-[28px_14px] bg-[#F5FAFF] p-5 sm:rounded-[36px_16px] sm:p-7 lg:min-w-[300px]">
                <QuoteForm initialSpecs={selectedSpecs} />
              </div>
            </div>
          </div>
        </PageContainer>
      </section>
    </div>
  );
}
