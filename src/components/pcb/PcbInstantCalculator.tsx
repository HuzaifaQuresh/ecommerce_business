import { useState, useRef, useMemo, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Upload,
  FileArchive,
  FileSpreadsheet,
  FileCode2,
  Check,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Cpu,
  Layers,
  Sparkles,
  ShieldCheck,
  Truck,
  MessageCircle,
  Download,
  X,
  Loader2,
  CheckCircle2,
  CircuitBoard,
  Grid,
  PenTool,
  PackageSearch,
  ArrowRight,
  Clock,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { analyzeGerberZip, type GerberAnalysis } from "@/lib/gerber-analyze";
import { isZipArchive } from "@/lib/zip-archive";
import { BomLcscTable, type BomLcscLine } from "@/components/pcb/BomLcscTable";
import { GerberPreviewStrip } from "@/components/pcb/GerberPreviewStrip";
import { Gerber3dPreview } from "@/components/pcb/Gerber3dPreview";
import { GerberPreviewPanels } from "@/components/pcb/GerberPreviewPanels";
import { calculatePcbQuote, DEFAULT_PCB_PRICING } from "@/lib/pcb-pricing";
import { getPcbPricingRates } from "@/lib/pcb-pricing-store";
import { parseBomBytes } from "@/lib/bom-parse";
import type { BomRow } from "@/lib/bom-parse";
import { parseCplBytes, type CplRow } from "@/lib/cpl-parse";
import { validateBomAgainstCpl } from "@/lib/bom-cpl-validate";
import { GerberAnalysisCard } from "@/components/pcb/GerberAnalysisCard";
import { PCB_SAMPLE_PATHS, SAMPLE_BOM_CSV, SAMPLE_CPL_CSV } from "@/lib/pcb-sample-files";
import { PcbOrderWizard, computePcbWizardStep } from "@/components/pcb/PcbOrderWizard";
import { CplValidationReport } from "@/components/pcb/CplValidationReport";
import { CplPlacementPreview } from "@/components/pcb/CplPlacementPreview";
import { BomPreview } from "@/components/pcb/BomPreview";
import { PcbQuoteBreakdown } from "@/components/pcb/PcbQuoteBreakdown";
import { QuoteStep, ServiceQuoteLayout } from "@/components/pcb/ServiceQuoteLayout";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { DEFAULT_PCB_PAGE, resolvePcbPage } from "@/lib/pcb-page";

export type PcbSpecs = {
  // Base
  baseMaterial: string;
  layers: number;
  length: number;
  width: number;
  quantity: number;
  // Specifications
  differentDesign: number;
  deliveryFormat: string;
  thickness: string;
  solderMask: string;
  silkscreen: string;
  materialType: string;
  surfaceFinish: string;
  // High-spec
  copperWeight: string;
  viaCovering: string;
  minViaHole: string;
  markOnPcb: string;
  electricalTest: string;
  goldFingers: string;
  castellatedHoles: string;
  // PCBA
  assemblyEnabled: boolean;
  pcbaType: string;
  assemblySide: string;
  pcbaQty: number;
  // Stencil
  stencilEnabled: boolean;
  stencilType: string;
  stencilSize: string;
  stencilSide: string;
  stencilQty: number;
  electropolishing: string;
  fiducials: string;
  purpose: string;
  // Cost
  pcbCostPkr: number;
  assemblyCostPkr: number;
  stencilCostPkr: number;
  totalPkr: number;
  // Files
  gerberFile?: { name: string; url: string; size: number } | null;
  bomFile?: { name: string; url: string; size: number } | null;
  cplFile?: { name: string; url: string; size: number } | null;
};

export type ActiveTabType =
  "fabrication" | "project_design" | "component_sourcing" | "equipment_supply";

type Props = {
  onApplySpecs?: (specs: PcbSpecs) => void;
  whatsappPhone?: string;
  activeTab?: ActiveTabType;
  onTabChange?: (tab: ActiveTabType) => void;
  hideTopCards?: boolean;
  /** Flatter quote layout (used on /quote — matches prototype wrap.pj) */
  compactForm?: boolean;
};

// Selection Button Component with Triangle Check Badge in Corner
function SelectButton({
  selected,
  onClick,
  children,
  className,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "relative inline-flex items-center justify-center rounded-lg border px-3 py-1.5 text-xs sm:text-sm font-medium transition select-none",
        selected
          ? "border-[#0052B4] bg-[#F0F7FF] text-[#0052B4] font-semibold shadow-2xs"
          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50/80",
        className,
      )}
    >
      {children}
      {selected && (
        <span
          className="absolute -bottom-[1px] -right-[1px] h-0 w-0 border-b-[10px] border-l-[10px] border-b-[#0052B4] border-l-transparent pointer-events-none"
          aria-hidden="true"
        />
      )}
    </button>
  );
}

// Tooltip Helper Icon
function InfoIcon({ text }: { text: string }) {
  return (
    <span
      className="inline-flex cursor-help items-center text-slate-400 hover:text-slate-600 transition"
      title={text}
    >
      <HelpCircle className="h-3.5 w-3.5 ml-1 inline" />
    </span>
  );
}

const PCB_COLORS = [
  { name: "Green", hex: "#16a34a" },
  { name: "Purple", hex: "#9333ea" },
  { name: "Red", hex: "#dc2626" },
  { name: "Yellow", hex: "#eab308" },
  { name: "Blue", hex: "#2563eb" },
  { name: "White", hex: "#f8fafc", isWhite: true },
  { name: "Black", hex: "#0f172a" },
];

export function PcbInstantCalculator({
  onApplySpecs,
  whatsappPhone = "923145480280",
  activeTab: controlledTab,
  onTabChange,
  hideTopCards = false,
  compactForm = false,
}: Props) {
  const shellClass = compactForm
    ? "rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 shadow-xs mb-0"
    : "rounded-3xl border-2 bg-white p-6 sm:p-8 shadow-md mb-6 animate-in fade-in-50 duration-300";
  const showInnerHeader = !hideTopCards && !compactForm;
  const { data: siteSettings } = useSiteSettings();
  // Internal tab state if not controlled from parent
  const [internalTab, setInternalTab] = useState<ActiveTabType>("fabrication");
  const activeTab = controlledTab ?? internalTab;

  const setActiveTab = (tab: ActiveTabType) => {
    if (onTabChange) onTabChange(tab);
    else setInternalTab(tab);
  };

  // Base State for PCB Fabrication
  const [baseMaterial, setBaseMaterial] = useState("FR-4");
  const [layers, setLayers] = useState(2);
  const [length, setLength] = useState(100);
  const [width, setWidth] = useState(100);
  const [quantity, setQuantity] = useState(5);

  // PCB Specifications State
  const [specOpen, setSpecOpen] = useState(true);
  const [differentDesign, setDifferentDesign] = useState(1);
  const [deliveryFormat, setDeliveryFormat] = useState("Single PCB");
  const [thickness, setThickness] = useState("1.6mm");
  const [solderMask, setSolderMask] = useState("Green");
  const [silkscreen, setSilkscreen] = useState("White");
  const [materialType, setMaterialType] = useState("FR4 TG140");
  const [surfaceFinish, setSurfaceFinish] = useState("HASL(with lead)");

  // High-spec State
  const [highSpecOpen, setHighSpecOpen] = useState(false);
  const [copperWeight, setCopperWeight] = useState("1 oz");
  const [viaCovering, setViaCovering] = useState("Tented");
  const [minViaHole, setMinViaHole] = useState("0.3mm/(0.4/0.45mm)");
  const [markOnPcb, setMarkOnPcb] = useState("Remove Mark");
  const [electricalTest, setElectricalTest] = useState("Flying Probe Random Test");
  const [goldFingers, setGoldFingers] = useState("No");
  const [castellatedHoles, setCastellatedHoles] = useState("No");

  // PCB Assembly State
  const [assemblyEnabled, setAssemblyEnabled] = useState(false);
  const [pcbaType, setPcbaType] = useState("Economic");
  const [assemblySide, setAssemblySide] = useState("Top side");
  const [pcbaQty, setPcbaQty] = useState(5);

  // Stencil State
  const [stencilEnabled, setStencilEnabled] = useState(false);
  const [stencilType, setStencilType] = useState("Non-framework");
  const [stencilSize, setStencilSize] = useState("Automatic (fits your board)");
  const [stencilSide, setStencilSide] = useState("Top");
  const [stencilQty, setStencilQty] = useState(1);
  const [electropolishing, setElectropolishing] = useState("No");
  const [fiducials, setFiducials] = useState("None");
  const [purpose, setPurpose] = useState("Solder paste");
  const [expressDelivery, setExpressDelivery] = useState(false);
  const [layersMismatchAck, setLayersMismatchAck] = useState(false);

  // Files State
  const [gerberFile, setGerberFile] = useState<{ name: string; url: string; size: number } | null>(
    null,
  );
  const [bomFile, setBomFile] = useState<{ name: string; url: string; size: number } | null>(null);
  const [cplFile, setCplFile] = useState<{ name: string; url: string; size: number } | null>(null);
  const [projectDocsFile, setProjectDocsFile] = useState<{
    name: string;
    url: string;
    size: number;
  } | null>(null);

  const [gerberAnalysis, setGerberAnalysis] = useState<GerberAnalysis | null>(null);
  const [gerberAnalyzing, setGerberAnalyzing] = useState(false);
  const [uploadingGerber, setUploadingGerber] = useState(false);
  /** Keeps upload UI visible while parse/upload run (avoids flashing back to empty dropzone). */
  const [pendingGerber, setPendingGerber] = useState<{ name: string; size: number } | null>(null);
  const [uploadingBom, setUploadingBom] = useState(false);
  const [bomMatching, setBomMatching] = useState(false);
  const [bomLcscLines, setBomLcscLines] = useState<BomLcscLine[]>([]);
  const [bomLcscHint, setBomLcscHint] = useState<string>("");
  const [bomLcscWarnings, setBomLcscWarnings] = useState<string[]>([]);
  const [lcscConfigured, setLcscConfigured] = useState(false);
  const [uploadingCpl, setUploadingCpl] = useState(false);
  const [uploadingProjectDocs, setUploadingProjectDocs] = useState(false);
  const [bomRows, setBomRows] = useState<BomRow[]>([]);
  const [cplRows, setCplRows] = useState<CplRow[]>([]);
  const [cplParseWarnings, setCplParseWarnings] = useState<string[]>([]);

  const pricingQuery = useQuery({
    queryKey: ["pcb-pricing-rates"],
    queryFn: () => getPcbPricingRates(),
    staleTime: 60_000,
  });
  const pricingRates = pricingQuery.data?.rates ?? DEFAULT_PCB_PRICING;

  const gerberInputRef = useRef<HTMLInputElement>(null);
  const gerberFromAuto = Boolean(gerberAnalysis);

  const layerOptions = useMemo(() => {
    const opts = [1, 2, 4, 6];
    if (gerberAnalysis?.layerCount === 8 && !opts.includes(8)) return [...opts, 8];
    return opts;
  }, [gerberAnalysis?.layerCount]);

  const gerberHasContent = Boolean(gerberFile || gerberAnalysis || pendingGerber);
  /** After upload: JLC-style front + back first; 3D on demand. */
  const [previewTab, setPreviewTab] = useState<"board" | "3d" | "parts" | "bom">("board");
  useEffect(() => {
    setPreviewTab("board");
  }, [gerberAnalysis?.fileName]);
  // After each upload, the top preview switches to that file's view (BOM list / parts on board);
  // when a file is removed, it falls back to the board view.
  useEffect(() => {
    setPreviewTab((t) => (bomRows.length ? "bom" : t === "bom" ? "board" : t));
  }, [bomRows]);
  useEffect(() => {
    setPreviewTab((t) => (cplRows.length ? "parts" : t === "parts" ? "board" : t));
  }, [cplRows]);

  function normalizeGerberAnalysis(input: GerberAnalysis): GerberAnalysis {
    return {
      ...input,
      layerPreviews: input.layerPreviews ?? [],
      drillHoleCount: input.drillHoleCount ?? 0,
      drillToolCount: input.drillToolCount ?? 0,
      boardShape: input.boardShape ?? "unknown",
      warnings: input.warnings ?? [],
      outlineConfidence: input.outlineConfidence ?? "missing",
    };
  }
  const bomInputRef = useRef<HTMLInputElement>(null);
  const cplInputRef = useRef<HTMLInputElement>(null);
  const projectDocsInputRef = useRef<HTMLInputElement>(null);

  // Dedicated Form State for Complete Project Design
  const [designScope, setDesignScope] = useState<string>("Schematic + PCB Layout");
  const [mcuPreference, setMcuPreference] = useState("ESP32 / STM32");
  const [targetDimensions, setTargetDimensions] = useState("Custom / As per enclosure");
  const [projectNotes, setProjectNotes] = useState("");

  // Dedicated Form State for Component Sourcing
  const [sourcingPreference, setSourcingPreference] = useState("DigiKey + Mouser + LCSC Genuine");
  const [sourcingQuantity, setSourcingQuantity] = useState("50 sets");

  // Dedicated Form State for Equipment Supply
  const [equipmentType, setEquipmentType] = useState("SMT Soldering & Rework Station");
  const [equipmentBrand, setEquipmentBrand] = useState("UNI-T / Quick / Siglent");
  const [equipmentQuantity, setEquipmentQuantity] = useState("");
  const [equipmentNotes, setEquipmentNotes] = useState("");

  // Quick Quote Submit Modal
  const [showOrderModal, setShowOrderModal] = useState(false);
  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [clientCity, setClientCity] = useState("Islamabad");
  const [clientNotes, setClientNotes] = useState("");
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [orderDone, setOrderDone] = useState(false);

  // ------------------ DYNAMIC PRICING ENGINE ------------------
  const { pcbCostPkr, assemblyCostPkr, stencilCostPkr, shippingPkr, totalPkr, weightKg } =
    useMemo(() => {
      const quote = calculatePcbQuote(
        {
          lengthMm: length,
          widthMm: width,
          quantity,
          layers,
          thickness,
          solderMask,
          baseMaterial,
          materialType,
          surfaceFinish,
          copperWeight,
          castellatedHoles,
          goldFingers,
          electricalTest,
          expressDelivery,
          assemblyEnabled,
          assemblySide,
          pcbaType,
          pcbaQty,
          stencilEnabled,
          stencilType,
          stencilSide,
          stencilQty,
        },
        pricingRates,
      );
      const componentTotalPkr =
        lcscConfigured && bomLcscLines.length
          ? Math.round(
              bomLcscLines.reduce(
                (s, l) =>
                  s +
                  l.totalUsd *
                    (1 + pricingRates.componentProcurementMargin) *
                    pricingRates.usdToPkr,
                0,
              ),
            )
          : 0;
      return {
        ...quote,
        totalPkr: quote.totalPkr + componentTotalPkr,
      };
    }, [
      length,
      width,
      layers,
      quantity,
      thickness,
      solderMask,
      baseMaterial,
      materialType,
      surfaceFinish,
      copperWeight,
      castellatedHoles,
      goldFingers,
      electricalTest,
      expressDelivery,
      assemblyEnabled,
      pcbaType,
      assemblySide,
      pcbaQty,
      stencilEnabled,
      stencilType,
      stencilSide,
      stencilQty,
      pricingRates,
      lcscConfigured,
      bomLcscLines,
    ]);

  const bomCplValidation = useMemo(() => {
    if (!assemblyEnabled || !bomRows.length || !cplRows.length) return null;
    return validateBomAgainstCpl(bomRows, cplRows, { lengthMm: length, widthMm: width });
  }, [assemblyEnabled, bomRows, cplRows, length, width]);

  const wizardMode = assemblyEnabled ? "pcba" : ("fab" as const);
  const wizardStep = computePcbWizardStep({
    mode: wizardMode,
    hasGerber: gerberHasContent,
    hasAnalysis: Boolean(gerberAnalysis),
    hasBom: bomRows.length > 0,
    hasCpl: cplRows.length > 0,
    submitted: orderDone,
  });

  useEffect(() => {
    if (!gerberAnalysis) return;
    const id = requestAnimationFrame(() => {
      document
        .getElementById("pcb-gerber-preview")
        ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
    return () => cancelAnimationFrame(id);
  }, [gerberAnalysis]);

  /** "Parts" preview: switch assembly on, then open the BOM or CPL file picker. */
  const openPartsUpload = (kind: "bom" | "cpl") => {
    setAssemblyEnabled(true);
    const open = () => (kind === "bom" ? bomInputRef : cplInputRef).current?.click();
    // The assembly section (with the file boxes) mounts on the next render.
    requestAnimationFrame(() => requestAnimationFrame(open));
  };

  const matchBomAgainstLcsc = async (file: File) => {
    setBomMatching(true);
    setBomLcscLines([]);
    setBomLcscWarnings([]);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/lcsc-match", { method: "POST", body: fd });
      const data = (await res.json()) as {
        ok?: boolean;
        lines?: BomLcscLine[];
        hint?: string;
        warnings?: string[];
        lcscConfigured?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) throw new Error(data.error || "BOM match failed");
      setBomLcscLines(data.lines ?? []);
      setBomLcscHint(data.hint ?? "");
      setBomLcscWarnings(data.warnings ?? []);
      setLcscConfigured(Boolean(data.lcscConfigured));
      if (!data.lcscConfigured) {
        toast.info("BOM parsed — LCSC live prices after API approval.");
      } else {
        toast.success("BOM matched against LCSC");
      }
    } catch (err) {
      toast.warning(err instanceof Error ? err.message : "Could not match BOM with LCSC");
    } finally {
      setBomMatching(false);
    }
  };

  // File Upload Handlers
  const handleFileUpload = async (file: File, type: "gerber" | "bom" | "cpl" | "project_docs") => {
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) {
      toast.error("File must be 50MB or smaller");
      return;
    }

    if (type === "gerber") {
      setGerberFile(null);
      setGerberAnalysis(null);
      setPendingGerber({ name: file.name, size: file.size });
      setGerberAnalyzing(true);
    }
    if (type === "bom") {
      setUploadingBom(true);
      setBomFile(null);
      setBomLcscLines([]);
      setBomLcscWarnings([]);
      setBomRows([]);
    }
    if (type === "cpl") {
      setUploadingCpl(true);
      setCplFile(null);
      setCplRows([]);
      setCplParseWarnings([]);
    }
    if (type === "project_docs") setUploadingProjectDocs(true);

    let gerberParsed = false;
    try {
      if (type === "gerber") {
        const zipOk = await isZipArchive(file);
        if (!zipOk) {
          toast.error(
            "Gerber auto-detect requires a .zip file. Re-export from KiCad/EasyEDA as ZIP (not RAR).",
          );
          setGerberAnalyzing(false);
          setPendingGerber(null);
          return;
        }
        try {
          let analysis: GerberAnalysis | null = null;
          const analyzeFd = new FormData();
          analyzeFd.append("file", file);
          try {
            const apiRes = await fetch("/api/gerber-analyze", { method: "POST", body: analyzeFd });
            const apiData = (await apiRes.json()) as {
              ok?: boolean;
              analysis?: GerberAnalysis;
              error?: string;
            };
            if (apiRes.ok && apiData.ok && apiData.analysis) {
              analysis = normalizeGerberAnalysis(apiData.analysis);
            }
          } catch {
            // fall back to in-browser analyze (offline / API blocked)
          }
          if (!analysis) {
            analysis = normalizeGerberAnalysis(await analyzeGerberZip(file));
          }
          setGerberAnalysis(analysis);
          setLayers(analysis.layerCount);
          setWidth(analysis.widthMm);
          setLength(analysis.lengthMm);
          setLayersMismatchAck(false);
          gerberParsed = true;
          toast.success("Gerber analyzed — layers and size filled automatically");
        } catch (parseErr) {
          const msg = parseErr instanceof Error ? parseErr.message : "Could not read Gerber ZIP";
          toast.warning(`${msg} You can still set layers and size manually.`);
        } finally {
          setGerberAnalyzing(false);
        }
      }

      if (type === "gerber") {
        setUploadingGerber(true);
      }

      if (type === "bom") {
        try {
          const parsed = await parseBomBytes(await file.arrayBuffer(), file.name);
          if (parsed.wrongFile) {
            toast.error(parsed.warnings[0] || "This is not a BOM file.");
            return;
          }
          setBomRows(parsed.rows);
          if (!parsed.rows.length) {
            toast.warning(parsed.warnings[0] || "No parts found in this BOM file.");
          } else if (parsed.warnings.length) {
            toast.warning(parsed.warnings[0]);
          }
          if (parsed.rows.length) void matchBomAgainstLcsc(file);
        } catch {
          setBomRows([]);
          toast.warning("Could not read this BOM file. Please use .csv or .xlsx.");
        }
      }
      if (type === "cpl") {
        try {
          const parsed = await parseCplBytes(await file.arrayBuffer(), file.name);
          if (parsed.wrongFile && parsed.rows.length) {
            toast.error(
              "This file has no X/Y position columns, so it is not a placement (CPL) file. If it is your parts list, upload it in the BOM box.",
            );
            return;
          }
          setCplRows(parsed.rows);
          setCplParseWarnings(parsed.warnings);
          if (!parsed.rows.length) {
            toast.warning(parsed.warnings[0] || "No placements found in this CPL file.");
          }
        } catch (err) {
          setCplRows([]);
          toast.warning(err instanceof Error ? err.message : "Could not read this CPL file.");
        }
      }

      const formData = new FormData();
      formData.append("file", file);
      formData.append("upload_type", type);
      formData.append("service", activeTab);

      const res = await fetch("/api/pcb-upload", {
        method: "POST",
        body: formData,
      });
      const raw = await res.text();
      let data: { ok?: boolean; url?: string; error?: string };
      try {
        data = JSON.parse(raw);
      } catch {
        // Server/edge returned an HTML error page instead of JSON.
        throw new Error(
          res.status === 413
            ? "File is too large for online upload — please email it to us after submitting."
            : `Upload server is busy (HTTP ${res.status}). Your quote still works — attach the file by email or WhatsApp.`,
        );
      }
      if (!res.ok || !data.ok || !data.url) {
        throw new Error(data.error || "Upload failed");
      }

      const fileData = { name: file.name, url: data.url, size: file.size };

      if (type === "gerber") {
        setGerberFile(fileData);
        setPendingGerber(null);
        if (!gerberParsed) {
          toast.success(`Gerber uploaded: ${file.name}`);
        }
      } else if (type === "bom") {
        setBomFile(fileData);
        toast.success(`BOM uploaded: ${file.name}`);
      } else if (type === "cpl") {
        setCplFile(fileData);
        toast.success(`CPL uploaded: ${file.name}`);
      } else if (type === "project_docs") {
        setProjectDocsFile(fileData);
        toast.success(`File uploaded: ${file.name}`);
      }
    } catch (err: any) {
      const message = err?.message || "Upload failed. Try again.";
      if (type === "gerber") {
        if (gerberParsed) {
          toast.warning(`Gerber details loaded, but cloud save failed: ${message}`);
          setPendingGerber(null);
        } else {
          toast.error(message);
          setPendingGerber(null);
        }
      } else {
        toast.error(message);
      }
    } finally {
      if (type === "gerber") {
        setUploadingGerber(false);
        setGerberAnalyzing(false);
      }
      if (type === "bom") setUploadingBom(false);
      if (type === "cpl") setUploadingCpl(false);
      if (type === "project_docs") setUploadingProjectDocs(false);
    }
  };

  // Sample File Generators
  const downloadSampleGerber = () => {
    const link = document.createElement("a");
    link.href = PCB_SAMPLE_PATHS.gerber2L;
    link.setAttribute("download", "SmartZone_Demo_2L_50x80mm_Gerber.zip");
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.info("Sample Gerber ZIP downloaded (2L, 50×80 mm)");
  };

  const downloadSampleBom = () => {
    const blob = new Blob([SAMPLE_BOM_CSV], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "SmartZone_Sample_BOM.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.info("Sample BOM downloaded");
  };

  const downloadSampleCpl = () => {
    const blob = new Blob([SAMPLE_CPL_CSV], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "SmartZone_Sample_CPL.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.info("Sample CPL downloaded");
  };

  // Generate Current Specs Object
  const currentSpecs: PcbSpecs = {
    baseMaterial,
    layers,
    length,
    width,
    quantity,
    differentDesign,
    deliveryFormat,
    thickness,
    solderMask,
    silkscreen,
    materialType,
    surfaceFinish,
    copperWeight,
    viaCovering,
    minViaHole,
    markOnPcb,
    electricalTest,
    goldFingers,
    castellatedHoles,
    assemblyEnabled,
    pcbaType,
    assemblySide,
    pcbaQty,
    stencilEnabled,
    stencilType,
    stencilSize,
    stencilSide,
    stencilQty,
    electropolishing,
    fiducials,
    purpose,
    pcbCostPkr,
    assemblyCostPkr,
    stencilCostPkr,
    totalPkr,
    gerberFile,
    bomFile,
    cplFile,
  };

  // WhatsApp Message Formatter
  const handleWhatsAppInquiry = () => {
    const waDigits = whatsappPhone.replace(/[^0-9]/g, "");
    let text = ``;

    if (activeTab === "fabrication") {
      text = `Hello SmartZone Pakistan! I need an Instant PCB Quote with specifications:\n\n`;
      text += `*PCB Manufacturing:*\n`;
      text += `- Board Size: ${length} x ${width} mm\n`;
      text += `- Layers: ${layers} Layer(s)\n`;
      text += `- Quantity: ${quantity} pcs\n`;
      text += `- Material: ${baseMaterial} (${materialType})\n`;
      text += `- Thickness: ${thickness}\n`;
      text += `- Color: ${solderMask} (Silkscreen: ${silkscreen})\n`;
      text += `- Surface Finish: ${surfaceFinish}\n`;
      text += `- Copper: ${copperWeight} | Via: ${viaCovering}\n\n`;

      if (assemblyEnabled) {
        text += `*PCB Assembly (PCBA):*\n`;
        text += `- Type: ${pcbaType} (${assemblySide})\n`;
        text += `- Assembled Qty: ${pcbaQty} boards\n`;
        text += `- BOM File: ${bomFile ? bomFile.name : "Ready to provide"}\n`;
        text += `- CPL File: ${cplFile ? cplFile.name : "Ready to provide"}\n\n`;
      }

      if (stencilEnabled) {
        text += `*SMT Stencil:*\n`;
        text += `- Type: ${stencilType} (${stencilSide})\n`;
        text += `- Qty: ${stencilQty} stencil(s)\n\n`;
      }

      if (gerberFile) {
        text += `- Gerber Download: ${gerberFile.url}\n`;
      }

      text += `*Estimated Total: Rs. ${totalPkr.toLocaleString()} PKR*\n`;
    } else if (activeTab === "project_design") {
      text = `Hello SmartZone! I would like to request Complete Project Design (Schematic + PCB Layout):\n\n`;
      text += `- Scope: ${designScope}\n`;
      text += `- MCU/Controller: ${mcuPreference}\n`;
      text += `- Dimensions: ${targetDimensions}\n`;
      if (projectNotes) text += `- Requirements: ${projectNotes}\n`;
      if (projectDocsFile) text += `- Attachment: ${projectDocsFile.url}\n`;
    } else if (activeTab === "component_sourcing") {
      text = `Hello SmartZone! I would like a quote for Component Sourcing & BOM Pricing:\n\n`;
      text += `- Sourcing Channel: ${sourcingPreference}\n`;
      text += `- Quantity: ${sourcingQuantity}\n`;
      if (bomFile) text += `- BOM File: ${bomFile.url} (${bomFile.name})\n`;
    } else {
      text = `Hello SmartZone! I need equipment / test lab tool quotation:\n\n`;
      text += `- Equipment: ${equipmentType}\n`;
      text += `- Brand Preference: ${equipmentBrand}\n`;
      text += `- Quantity / Units: ${equipmentQuantity.trim() || "Not specified"}\n`;
      if (equipmentNotes) text += `- Notes: ${equipmentNotes}\n`;
    }

    text += `\nPlease confirm feasibility and best quotation. Thank you!`;
    window.open(`https://wa.me/${waDigits}?text=${encodeURIComponent(text)}`, "_blank");
  };

  // Submit Order to Backend
  const handleFinalOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim() || !clientEmail.trim() || !clientPhone.trim()) {
      toast.error("Please fill your Name, Email, and WhatsApp number");
      return;
    }

    setSubmittingOrder(true);
    try {
      let serviceTitle = "PCB Fabrication";
      let summaryMessage = "";

      if (activeTab === "fabrication") {
        serviceTitle = assemblyEnabled ? "PCB Fabrication & Assembly" : "PCB Fabrication";
        summaryMessage =
          `PCB Fabrication & Assembly Order Specs:\n` +
          `- Size: ${length}x${width}mm, ${layers} Layers, ${quantity} pcs\n` +
          `- Material: ${baseMaterial}, ${thickness}, ${solderMask}, ${surfaceFinish}\n` +
          `- PCBA: ${assemblyEnabled ? `YES (${pcbaType}, ${assemblySide}, ${pcbaQty} boards)` : "No"}\n` +
          `- Stencil: ${stencilEnabled ? `YES (${stencilType}, ${stencilSide})` : "No"}\n` +
          `- Est. Total: Rs. ${totalPkr.toLocaleString()}\n` +
          `- Gerber File: ${gerberFile ? `${gerberFile.name} (${gerberFile.url})` : "None"}\n` +
          `- BOM File: ${bomFile ? `${bomFile.name} (${bomFile.url})` : "None"}\n` +
          `- CPL File: ${cplFile ? `${cplFile.name} (${cplFile.url})` : "None"}\n\n` +
          `Customer Notes: ${clientNotes || "Standard DFM check requested."}`;
      } else if (activeTab === "project_design") {
        serviceTitle = "Complete Project Design";
        summaryMessage =
          `Project Design Request:\n` +
          `- Scope: ${designScope}\n` +
          `- Controller: ${mcuPreference}\n` +
          `- Dimensions: ${targetDimensions}\n` +
          `- Specifications: ${projectNotes}\n` +
          `- Attachment: ${projectDocsFile ? `${projectDocsFile.name} (${projectDocsFile.url})` : "None"}`;
      } else if (activeTab === "component_sourcing") {
        serviceTitle = "Component Sourcing";
        summaryMessage =
          `Component Sourcing Request:\n` +
          `- Channel: ${sourcingPreference}\n` +
          `- Target Quantity: ${sourcingQuantity}\n` +
          `- BOM File: ${bomFile ? `${bomFile.name} (${bomFile.url})` : "None"}\n` +
          `- Notes: ${clientNotes}`;
      } else {
        serviceTitle = "Equipment Supply";
        summaryMessage =
          `Equipment Supply Request:\n` +
          `- Type: ${equipmentType}\n` +
          `- Brand: ${equipmentBrand}\n` +
          `- Quantity / Units: ${equipmentQuantity.trim() || "Not specified"}\n` +
          `- Notes: ${equipmentNotes || clientNotes}\n` +
          `- Attachment: ${projectDocsFile ? `${projectDocsFile.name} (${projectDocsFile.url})` : "None"}`;
      }

      const serviceFiles =
        activeTab === "fabrication"
          ? [gerberFile, ...(assemblyEnabled ? [bomFile, cplFile] : [])]
          : activeTab === "project_design"
            ? [projectDocsFile]
            : activeTab === "component_sourcing"
              ? [bomFile]
              : [projectDocsFile];
      const attachments = serviceFiles
        .filter((f): f is { name: string; url: string; size: number } => Boolean(f?.url))
        .map((f) => ({ name: f.name, url: f.url, size: f.size }));

      const res = await fetch("/api/inbox", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: clientName,
          email: clientEmail,
          phone: clientPhone,
          service: serviceTitle,
          quantity:
            activeTab === "fabrication"
              ? `${quantity} pcs (${length}x${width}mm)`
              : activeTab === "component_sourcing"
                ? sourcingQuantity.trim()
                : activeTab === "equipment_supply"
                  ? equipmentQuantity.trim()
                  : undefined,
          budget:
            activeTab === "fabrication" ? `Rs. ${totalPkr.toLocaleString()}` : "Quotation Required",
          message: summaryMessage,
          city: clientCity,
          attachments,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Submission failed");
      }

      setOrderDone(true);
      toast.success("Quote request submitted! Our engineers will contact you shortly.");
      if (onApplySpecs) onApplySpecs(currentSpecs);
    } catch (err: any) {
      toast.error(err.message || "Failed to submit quote. Please use WhatsApp direct quote.");
    } finally {
      setSubmittingOrder(false);
    }
  };

  // ── Request-a-quote services (project design, sourcing, equipment) ──
  const pcbPage = resolvePcbPage(siteSettings);
  const serviceImage = (keyword: string) =>
    pcbPage.services.find((s) => s.title.toLowerCase().includes(keyword))?.image ||
    DEFAULT_PCB_PAGE.services.find((s) => s.title.toLowerCase().includes(keyword))?.image;

  const projectNotesOk = projectNotes.trim().length >= 10;
  const projectStep = orderDone ? 4 : !projectNotesOk ? 1 : projectDocsFile ? 3 : 2;
  const bomPartCount = bomRows.reduce((n, r) => n + (r.dnp ? 0 : r.qty || 0), 0);
  const sourcingStep = orderDone ? 3 : !bomFile ? 0 : !sourcingQuantity.trim() ? 1 : 2;
  const equipmentStep = orderDone ? 4 : !equipmentQuantity.trim() ? 1 : projectDocsFile ? 3 : 2;

  /** Check the required steps, then open the contact form. */
  const requestServiceQuote = () => {
    if (activeTab === "project_design" && !projectNotesOk) {
      toast.error("Step 2: please describe what your device should do.");
      document.getElementById("project-notes")?.focus();
      return;
    }
    if (activeTab === "component_sourcing" && !bomFile) {
      toast.error(
        uploadingBom
          ? "Your BOM is still uploading — one moment."
          : "Step 1: please upload your BOM (parts list) file.",
      );
      return;
    }
    if (activeTab === "equipment_supply" && !equipmentQuantity.trim()) {
      toast.error("Step 2: please enter how many units you need.");
      document.getElementById("equipment-qty")?.focus();
      return;
    }
    if (uploadingProjectDocs) {
      toast.error("Your file is still uploading — one moment.");
      return;
    }
    setOrderDone(false);
    setShowOrderModal(true);
  };

  const projectDocsUpload = (label: string, accept: string, helpText: string) => (
    <div
      role="button"
      tabIndex={0}
      onClick={() => projectDocsInputRef.current?.click()}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          projectDocsInputRef.current?.click();
        }
      }}
      className="cursor-pointer rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/60 p-4 text-center transition hover:border-[#0052B4] hover:bg-blue-50/30"
    >
      <input
        ref={projectDocsInputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) handleFileUpload(f, "project_docs");
        }}
      />
      {uploadingProjectDocs ? (
        <div className="flex items-center justify-center gap-2 py-2 text-xs text-[#0052B4]">
          <Loader2 className="h-4 w-4 animate-spin" /> Uploading {label.toLowerCase()}...
        </div>
      ) : projectDocsFile ? (
        <div className="flex items-center justify-between gap-3 text-left">
          <div className="flex min-w-0 items-center gap-2.5 text-xs font-semibold text-slate-800">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            <div className="min-w-0">
              <div className="truncate">{projectDocsFile.name}</div>
              <div className="text-[11px] font-normal text-slate-500">
                {(projectDocsFile.size / 1024).toFixed(1)} KB · uploaded
              </div>
            </div>
          </div>
          <Button
            size="sm"
            variant="ghost"
            onClick={(e) => {
              e.stopPropagation();
              setProjectDocsFile(null);
            }}
            className="h-8 text-xs text-rose-600"
          >
            Remove
          </Button>
        </div>
      ) : (
        <div className="py-1 text-xs text-slate-500">
          <Upload className="mx-auto mb-1.5 h-5 w-5 text-[#0052B4]" />
          <span className="font-semibold text-slate-800">
            Click to upload {label.toLowerCase()}
          </span>
          <p className="mt-0.5 text-[11px]">{helpText}</p>
        </div>
      )}
    </div>
  );

  return (
    <div id="pcb-calculator" className="w-full scroll-mt-24">
      {/* DYNAMIC OPENED PANEL RIGHT UNDER THE CARDS */}
      <div id="open-quote-panel" className="scroll-mt-24">
        {/* VIEW 1: COMPLETE PROJECT DESIGN QUOTE */}
        {activeTab === "project_design" && (
          <div className={cn(shellClass, !compactForm && "border-[#0052B4]/40")}>
            <ServiceQuoteLayout
              image={serviceImage("design")}
              imageAlt="Complete electronics project design – SmartZone"
              badge="Hardware R&D · Engineer led"
              highlights={[
                "Schematic, PCB layout and production files",
                "Component selection with parts you can buy",
                "Prototype, testing and firmware on request",
              ]}
              steps={["Scope", "Requirements", "Sketch / files", "Contact", "Submit"]}
              activeStep={projectStep}
              summary={[
                { label: "Scope", value: designScope },
                { label: "Controller", value: mcuPreference },
                { label: "Board size", value: targetDimensions },
                {
                  label: "Requirements",
                  value: projectNotesOk ? "Written" : "Not written yet",
                },
              ]}
              priceLabel="Free engineering quote"
              priceNote="Custom quote in 24h after we review your requirements"
              files={[{ label: "Sketch / spec", name: projectDocsFile?.name ?? null }]}
              submitLabel="Submit design request"
              submitting={submittingOrder}
              onSubmit={requestServiceQuote}
              onWhatsApp={handleWhatsAppInquiry}
            >
              <QuoteStep n={1} title="What do you need?" done>
                <div className="flex flex-wrap gap-2">
                  {[
                    "Schematic Design only",
                    "Schematic + PCB Layout",
                    "Full Turnkey (Schematic + Layout + Prototype)",
                    "Firmware / Embedded C Development",
                  ].map((scope) => (
                    <SelectButton
                      key={scope}
                      selected={designScope === scope}
                      onClick={() => setDesignScope(scope)}
                      className="h-auto min-h-8 py-1.5 text-left"
                    >
                      {scope}
                    </SelectButton>
                  ))}
                </div>
              </QuoteStep>

              <QuoteStep
                n={2}
                title="Describe your device"
                hint="What should it do? Power, inputs, outputs, wireless, sensors."
                done={projectNotesOk}
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <Label className="text-xs font-medium text-slate-700">
                      Controller / MCU (if known)
                    </Label>
                    <Input
                      value={mcuPreference}
                      onChange={(e) => setMcuPreference(e.target.value)}
                      placeholder="e.g. ESP32, STM32, RP2040, PIC"
                      className="mt-1 h-9 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-medium text-slate-700">
                      Board size / enclosure
                    </Label>
                    <Input
                      value={targetDimensions}
                      onChange={(e) => setTargetDimensions(e.target.value)}
                      placeholder="e.g. 80x50mm or enclosure model"
                      className="mt-1 h-9 text-xs"
                    />
                  </div>
                </div>
                <Label
                  htmlFor="project-notes"
                  className="mt-4 block text-xs font-medium text-slate-700"
                >
                  Functions and requirements *
                </Label>
                <textarea
                  id="project-notes"
                  rows={4}
                  value={projectNotes}
                  onChange={(e) => setProjectNotes(e.target.value)}
                  placeholder="e.g. 12V input, ESP32 with Wi-Fi, 4 relays, 2 temperature sensors, RS485 to a PLC, small LCD..."
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-xs leading-relaxed focus:border-[#0052B4] focus:outline-hidden"
                />
              </QuoteStep>

              <QuoteStep
                n={3}
                title="Sketch, block diagram or document"
                hint="A hand drawing photo, old schematic or requirement PDF helps us quote faster."
                done={Boolean(projectDocsFile)}
                optional
              >
                {projectDocsUpload(
                  "your file",
                  ".pdf,.zip,.rar,.png,.jpg,.jpeg",
                  "PDF, PNG, JPG, ZIP or RAR · max 50 MB",
                )}
              </QuoteStep>

              <QuoteStep
                n={4}
                title="Your contact details"
                hint="Press the submit button — a short form asks for your name, WhatsApp, email and city."
              >
                <Button
                  type="button"
                  onClick={requestServiceQuote}
                  className="h-10 rounded-xl bg-[#0052B4] px-5 text-sm font-bold text-white hover:bg-[#004192]"
                >
                  Continue to contact details
                </Button>
              </QuoteStep>
            </ServiceQuoteLayout>
          </div>
        )}

        {/* VIEW 2: ONLINE PCB QUOTE (Screenshots 2 to 7) */}
        {activeTab === "fabrication" && (
          <div
            id="pcb-quote-calculator"
            className={cn(shellClass, !compactForm && "border-[#0052B4]/40")}
          >
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* MAIN: GERBER + PREVIEW on top, FAB / PCBA OPTIONS below (one wide column) */}
              <div className="min-w-0 space-y-4 lg:col-span-8">
                {/* GERBER + 2D/3D PREVIEW */}
                <div className="space-y-4">
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                    <PcbOrderWizard mode={wizardMode} activeIndex={wizardStep} />
                    <div className="flex items-center justify-between gap-3 mb-4">
                      <h2 className="text-lg font-bold text-slate-900 sm:text-xl">
                        Online PCB Quote
                      </h2>
                      <div className="flex items-center gap-2">
                        {!hideTopCards ? (
                          <span className="text-[11px] font-semibold text-[#0052B4] bg-blue-50 px-2.5 py-0.5 rounded-full">
                            Instant Online Pricing
                          </span>
                        ) : null}
                        {gerberHasContent ? (
                          <button
                            type="button"
                            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 hover:text-[#0052B4]"
                            onClick={() => gerberInputRef.current?.click()}
                          >
                            <Upload className="h-4 w-4" />
                            Re-Upload
                          </button>
                        ) : null}
                      </div>
                    </div>

                    <input
                      ref={gerberInputRef}
                      type="file"
                      accept=".zip,application/zip,application/x-zip-compressed"
                      className="hidden"
                      onChange={(e) => {
                        const picked = e.target.files?.[0];
                        if (picked) handleFileUpload(picked, "gerber");
                        e.target.value = "";
                      }}
                    />

                    {(gerberAnalyzing || uploadingGerber) && !gerberAnalysis && !gerberFile ? (
                      <div
                        id="gerber-upload-result"
                        className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#0052B4]/40 bg-blue-50/30 p-8"
                      >
                        <Loader2 className="h-8 w-8 animate-spin text-[#0052B4]" />
                        <p className="mt-2 text-xs font-semibold text-slate-700">
                          {pendingGerber?.name
                            ? `Reading ${pendingGerber.name}…`
                            : "Reading your Gerber package…"}
                        </p>
                        <p className="mt-1 text-[10px] text-slate-500">
                          Detecting layers, size &amp; board preview
                        </p>
                      </div>
                    ) : gerberHasContent ? (
                      <div id="gerber-upload-result" className="space-y-3">
                        {gerberAnalysis && (gerberAnalysis.topSvg || gerberAnalysis.bottomSvg) ? (
                          <>
                            {previewTab === "3d" ? (
                              <Gerber3dPreview
                                analysis={gerberAnalysis}
                                thicknessLabel={thickness}
                                cplRows={cplRows}
                                bomRows={bomRows}
                              />
                            ) : previewTab === "bom" && bomRows.length ? (
                              <BomPreview className="mt-0" bomRows={bomRows} cplRows={cplRows} />
                            ) : previewTab === "parts" && cplRows.length ? (
                              <CplPlacementPreview
                                className="mt-0"
                                topSvg={gerberAnalysis.topSvg}
                                bottomSvg={gerberAnalysis.bottomSvg}
                                cplRows={cplRows}
                                bomRows={bomRows}
                              />
                            ) : previewTab === "parts" ? (
                              <div className="rounded-lg border border-dashed border-[#0052B4]/40 bg-blue-50/40 px-4 py-6 text-center">
                                <p className="text-sm font-semibold text-slate-800">
                                  See your parts on the board
                                </p>
                                <p className="mx-auto mt-1 max-w-md text-xs text-slate-600">
                                  Upload the BOM (parts list) and the CPL (X, Y placement file).
                                  Each part is then shown on this board, top and bottom, and in 3D.
                                </p>
                                <div className="mt-3 flex flex-wrap justify-center gap-2">
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant={bomRows.length ? "outline" : "default"}
                                    onClick={() => openPartsUpload("bom")}
                                    className="h-8 text-xs"
                                  >
                                    <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5" />
                                    {bomRows.length
                                      ? `BOM added (${bomRows.length})`
                                      : "Upload BOM"}
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    onClick={() => openPartsUpload("cpl")}
                                    className="h-8 text-xs"
                                  >
                                    <FileCode2 className="mr-1.5 h-3.5 w-3.5" />
                                    Upload CPL
                                  </Button>
                                </div>
                              </div>
                            ) : (
                              <GerberPreviewPanels
                                topSvg={gerberAnalysis.topSvg}
                                bottomSvg={gerberAnalysis.bottomSvg}
                              />
                            )}
                            <div
                              role="tablist"
                              aria-label="Preview type"
                              className="flex flex-wrap justify-center gap-1.5"
                            >
                              {(
                                [
                                  ["board", "Front & back"],
                                  ["parts", cplRows.length ? `Parts (${cplRows.length})` : "Parts"],
                                  ...(bomRows.length
                                    ? ([["bom", `BOM (${bomRows.length})`]] as const)
                                    : []),
                                  ["3d", cplRows.length ? "3D with parts" : "3D view"],
                                ] as const
                              ).map(([id, label]) => (
                                <button
                                  key={id}
                                  type="button"
                                  role="tab"
                                  aria-selected={previewTab === id}
                                  onClick={() => setPreviewTab(id)}
                                  className={cn(
                                    "rounded-full border px-3 py-1 text-xs font-semibold transition",
                                    previewTab === id
                                      ? "border-[#0052B4] bg-[#0052B4] text-white"
                                      : "border-slate-200 bg-white text-slate-600 hover:border-[#0052B4]/50",
                                  )}
                                >
                                  {label}
                                </button>
                              ))}
                            </div>
                          </>
                        ) : null}
                        {gerberAnalysis ? (
                          <GerberAnalysisCard
                            analysis={gerberAnalysis}
                            uploading={uploadingGerber}
                            variant="caption"
                            className="!text-left"
                          />
                        ) : (gerberFile ?? pendingGerber) ? (
                          <p className="text-center text-xs text-slate-600">
                            {(gerberFile ?? pendingGerber)!.name}
                            {gerberFile ? " — set size & layers below if needed." : " — analyzing…"}
                          </p>
                        ) : null}
                        {gerberAnalysis && !gerberAnalysis.topSvg && !gerberAnalysis.bottomSvg ? (
                          <p className="text-center text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                            Preview unavailable — size and layers still applied when detected.
                            Include .GTL / .GBL / .GKO in your ZIP.
                          </p>
                        ) : null}
                      </div>
                    ) : (
                      <div
                        onClick={() => gerberInputRef.current?.click()}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault();
                          if (e.dataTransfer.files?.[0]) {
                            handleFileUpload(e.dataTransfer.files[0], "gerber");
                          }
                        }}
                        className="cursor-pointer rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/60 p-6 text-center transition-all hover:border-[#0052B4] hover:bg-blue-50/20"
                      >
                        <Button
                          type="button"
                          className="bg-[#0052B4] hover:bg-[#004192] text-white font-semibold rounded-lg text-sm px-5 py-2.5 inline-flex items-center gap-2 shadow-xs"
                        >
                          <Upload className="h-4 w-4" />
                          Add Gerber file
                        </Button>
                        <p className="mt-3 text-xs text-slate-500">
                          Drop your Gerber{" "}
                          <span className="font-semibold text-slate-700">.zip</span> only · max 50
                          MB · we unzip & detect layers, size & preview automatically
                        </p>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            downloadSampleGerber();
                          }}
                          className="mt-2 inline-flex items-center gap-1 text-[11px] text-[#0052B4] hover:underline underline-offset-2"
                        >
                          <Download className="h-3 w-3" />
                          Download demo Gerber (2L, 50×80 mm)
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* FAB / PCBA OPTIONS */}
                <div className="space-y-4">
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                    {/* BASE PARAMETERS */}
                    <div className="space-y-4">
                      {/* Base Material */}
                      <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                        <div className="shrink-0 sm:w-40 text-sm font-medium text-slate-700 flex items-center">
                          Base Material{" "}
                          <InfoIcon text="FR-4 is standard glass-reinforced epoxy. Aluminum is ideal for high-power LED/drivers." />
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <SelectButton
                            selected={baseMaterial === "FR-4"}
                            onClick={() => setBaseMaterial("FR-4")}
                            className="gap-2 px-4"
                          >
                            <CircuitBoard className="h-3.5 w-3.5 text-emerald-600" />
                            FR-4
                          </SelectButton>
                          <SelectButton
                            selected={baseMaterial === "Aluminum"}
                            onClick={() => setBaseMaterial("Aluminum")}
                            className="gap-2 px-4"
                          >
                            <Grid className="h-3.5 w-3.5 text-slate-500" />
                            Aluminum
                          </SelectButton>
                        </div>
                      </div>

                      {/* Layers */}
                      <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                        <div className="shrink-0 sm:w-40 text-sm font-medium text-slate-700 flex items-center">
                          Layers{" "}
                          {gerberFromAuto ? (
                            <span className="ml-1 text-[9px] font-bold uppercase text-emerald-600">
                              from Gerber
                            </span>
                          ) : null}{" "}
                          <InfoIcon text="Number of copper routing layers in your PCB." />
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {layerOptions.map((l) => (
                            <SelectButton
                              key={l}
                              selected={layers === l}
                              onClick={() => {
                                setLayers(l);
                                if (gerberAnalysis && l !== gerberAnalysis.layerCount)
                                  setLayersMismatchAck(false);
                              }}
                              className="w-12 h-8"
                            >
                              {l}
                            </SelectButton>
                          ))}
                        </div>
                      </div>

                      {gerberAnalysis && layers !== gerberAnalysis.layerCount ? (
                        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
                          You changed from auto-detected{" "}
                          <strong>{gerberAnalysis.layerCount}</strong> layers. Confirm this matches
                          your Gerber before ordering.
                          {!layersMismatchAck ? (
                            <button
                              type="button"
                              className="ml-2 font-semibold text-[#0052B4] underline"
                              onClick={() => setLayersMismatchAck(true)}
                            >
                              I confirm
                            </button>
                          ) : (
                            <span className="ml-2 font-semibold text-emerald-700">Confirmed</span>
                          )}
                        </div>
                      ) : null}

                      {/* Dimensions */}
                      <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                        <div className="shrink-0 sm:w-40 text-sm font-medium text-slate-700 flex items-center">
                          Dimensions{" "}
                          {gerberFromAuto ? (
                            <span className="ml-1 text-[9px] font-bold uppercase text-emerald-600">
                              from Gerber
                            </span>
                          ) : null}{" "}
                          <InfoIcon text="Board outline length and width in millimeters." />
                        </div>
                        <div className="flex items-center gap-2">
                          <Input
                            type="number"
                            min={5}
                            max={1200}
                            value={width}
                            onChange={(e) => setWidth(Math.max(5, Number(e.target.value) || 5))}
                            className={cn(
                              "h-8 w-24 text-center text-xs",
                              gerberFromAuto && "border-emerald-300 bg-emerald-50/50",
                            )}
                            placeholder="Width"
                          />
                          <span className="text-slate-400 text-xs">×</span>
                          <Input
                            type="number"
                            min={5}
                            max={1200}
                            value={length}
                            onChange={(e) => setLength(Math.max(5, Number(e.target.value) || 5))}
                            className={cn(
                              "h-8 w-24 text-center text-xs",
                              gerberFromAuto && "border-emerald-300 bg-emerald-50/50",
                            )}
                            placeholder="Length"
                          />
                          <span className="text-xs text-slate-500 font-medium ml-1">mm</span>
                        </div>
                      </div>

                      {/* PCB Qty */}
                      <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                        <div className="shrink-0 sm:w-40 text-sm font-medium text-slate-700 flex items-center">
                          PCB Qty <InfoIcon text="Total board quantity to manufacture." />
                        </div>
                        <div>
                          <select
                            value={quantity}
                            onChange={(e) => setQuantity(Number(e.target.value))}
                            className="h-8 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 shadow-2xs focus:border-[#0052B4] focus:outline-hidden"
                          >
                            {[5, 10, 15, 20, 25, 30, 50, 75, 100, 150, 200, 250, 500, 1000].map(
                              (q) => (
                                <option key={q} value={q}>
                                  {q} pcs
                                </option>
                              ),
                            )}
                          </select>
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6 border-t border-slate-100 pt-4">
                        <div className="shrink-0 sm:w-40 text-sm font-medium text-slate-700">
                          Delivery speed
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <SelectButton
                            selected={!expressDelivery}
                            onClick={() => setExpressDelivery(false)}
                            className="h-8"
                          >
                            Standard (7–10 d)
                          </SelectButton>
                          <SelectButton
                            selected={expressDelivery}
                            onClick={() => setExpressDelivery(true)}
                            className="h-8"
                          >
                            Express (+PKR)
                          </SelectButton>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 2. PCB SPECIFICATIONS (ACCORDION) */}
                  <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setSpecOpen(!specOpen)}
                      className="w-full flex items-center justify-between p-4 bg-slate-50/70 hover:bg-slate-50 text-left transition"
                    >
                      <span className="text-sm font-bold text-slate-800">PCB Specifications</span>
                      {specOpen ? (
                        <ChevronUp className="h-4 w-4 text-slate-500" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-slate-500" />
                      )}
                    </button>

                    {specOpen && (
                      <div className="p-5 space-y-4 border-t border-slate-100">
                        {/* Different Design */}
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                          <div className="shrink-0 sm:w-40 text-sm font-medium text-slate-700 flex items-center">
                            Different Design{" "}
                            <InfoIcon text="How many individual PCB designs are panelized together." />
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {[1, 2, 3, 4].map((d) => (
                              <SelectButton
                                key={d}
                                selected={differentDesign === d}
                                onClick={() => setDifferentDesign(d)}
                                className="w-10 h-8"
                              >
                                {d}
                              </SelectButton>
                            ))}
                          </div>
                        </div>

                        {/* Delivery Format */}
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                          <div className="shrink-0 sm:w-40 text-sm font-medium text-slate-700 flex items-center">
                            Delivery Format{" "}
                            <InfoIcon text="Supplied as single individual cut boards or panelized with v-cuts/tabs." />
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {["Single PCB", "Panel by Customer", "Panel by SA"].map((fmt) => (
                              <SelectButton
                                key={fmt}
                                selected={deliveryFormat === fmt}
                                onClick={() => setDeliveryFormat(fmt)}
                                className="h-8"
                              >
                                {fmt}
                              </SelectButton>
                            ))}
                          </div>
                        </div>

                        {/* PCB Thickness */}
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                          <div className="shrink-0 sm:w-40 text-sm font-medium text-slate-700 flex items-center">
                            PCB Thickness{" "}
                            <InfoIcon text="Total board thickness. Standard is 1.6mm." />
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {["0.4mm", "0.6mm", "0.8mm", "1.0mm", "1.2mm", "1.6mm", "2.0mm"].map(
                              (th) => (
                                <SelectButton
                                  key={th}
                                  selected={thickness === th}
                                  onClick={() => setThickness(th)}
                                  className="h-8"
                                >
                                  {th}
                                </SelectButton>
                              ),
                            )}
                          </div>
                        </div>

                        {/* PCB Color (Color circles) */}
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                          <div className="shrink-0 sm:w-40 text-sm font-medium text-slate-700 flex items-center">
                            PCB Color <InfoIcon text="Solder mask protective layer color." />
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {PCB_COLORS.map((col) => (
                              <SelectButton
                                key={col.name}
                                selected={solderMask === col.name}
                                onClick={() => setSolderMask(col.name)}
                                className="gap-2 h-8"
                              >
                                <span
                                  className={cn(
                                    "h-3 w-3 rounded-full shrink-0",
                                    col.isWhite ? "border border-slate-300" : "",
                                  )}
                                  style={{ backgroundColor: col.hex }}
                                />
                                {col.name}
                              </SelectButton>
                            ))}
                          </div>
                        </div>

                        {/* Silkscreen */}
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                          <div className="shrink-0 sm:w-40 text-sm font-medium text-slate-700 flex items-center">
                            Silkscreen{" "}
                            <InfoIcon text="Color for text annotations, logos, and component pin indicators." />
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {["White", "Black"].map((ss) => (
                              <SelectButton
                                key={ss}
                                selected={silkscreen === ss}
                                onClick={() => setSilkscreen(ss)}
                                className="gap-1.5 h-8"
                              >
                                <span
                                  className={cn(
                                    "h-2.5 w-2.5 rounded-full shrink-0 border",
                                    ss === "White"
                                      ? "bg-white border-slate-300"
                                      : "bg-black border-black",
                                  )}
                                />
                                {ss}
                              </SelectButton>
                            ))}
                          </div>
                        </div>

                        {/* Material Type */}
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                          <div className="shrink-0 sm:w-40 text-sm font-medium text-slate-700 flex items-center">
                            Material Type{" "}
                            <InfoIcon text="Glass transition temperature (Tg). TG140 is standard high quality." />
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {["FR4 TG140", "FR4 TG150/170"].map((mat) => (
                              <SelectButton
                                key={mat}
                                selected={materialType === mat}
                                onClick={() => setMaterialType(mat)}
                                className="h-8"
                              >
                                {mat}
                              </SelectButton>
                            ))}
                          </div>
                        </div>

                        {/* Surface Finish */}
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                          <div className="shrink-0 sm:w-40 text-sm font-medium text-slate-700 flex items-center">
                            Surface Finish{" "}
                            <InfoIcon text="Copper pad protection: HASL lead/leadfree, ENIG gold plating, or OSP." />
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {["OSP", "HASL(with lead)", "LeadFree HASL", "ENIG (Gold plating)"].map(
                              (fin) => (
                                <SelectButton
                                  key={fin}
                                  selected={surfaceFinish === fin}
                                  onClick={() => setSurfaceFinish(fin)}
                                  className="h-8"
                                >
                                  {fin}
                                </SelectButton>
                              ),
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 3. HIGH-SPEC OPTIONS (ACCORDION - Screenshot 4) */}
                  <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setHighSpecOpen(!highSpecOpen)}
                      className="w-full flex items-center justify-between p-4 bg-slate-50/70 hover:bg-slate-50 text-left transition"
                    >
                      <span className="text-sm font-bold text-slate-800">High-spec Options</span>
                      {highSpecOpen ? (
                        <ChevronUp className="h-4 w-4 text-slate-500" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-slate-500" />
                      )}
                    </button>

                    {highSpecOpen && (
                      <div className="p-5 space-y-4 border-t border-slate-100">
                        {/* Outer Copper Weight */}
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                          <div className="shrink-0 sm:w-40 text-sm font-medium text-slate-700 flex items-center">
                            Outer Copper Weight{" "}
                            <InfoIcon text="1 oz is standard (~35um). 2 oz is used for high current power tracks." />
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {["1 oz", "2 oz", "2.5 oz", "3.5 oz", "4.5 oz"].map((cw) => (
                              <SelectButton
                                key={cw}
                                selected={copperWeight === cw}
                                onClick={() => setCopperWeight(cw)}
                                className="h-8"
                              >
                                {cw}
                              </SelectButton>
                            ))}
                          </div>
                        </div>

                        {/* Via Covering */}
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                          <div className="shrink-0 sm:w-40 text-sm font-medium text-slate-700 flex items-center">
                            Via Covering <InfoIcon text="Tented vias are covered by solder mask." />
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {["Tented", "Untented", "Plugged", "Epoxy Filled & Capped"].map(
                              (vc) => (
                                <SelectButton
                                  key={vc}
                                  selected={viaCovering === vc}
                                  onClick={() => setViaCovering(vc)}
                                  className="h-8"
                                >
                                  {vc}
                                </SelectButton>
                              ),
                            )}
                          </div>
                        </div>

                        {/* Min via hole size/diameter */}
                        <div className="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6">
                          <div className="shrink-0 sm:w-40 text-sm font-medium text-slate-700 flex items-center pt-1">
                            Min via hole size{" "}
                            <InfoIcon text="Smallest via hole diameter in your board." />
                          </div>
                          <div>
                            <SelectButton
                              selected={minViaHole === "0.3mm/(0.4/0.45mm)"}
                              onClick={() => setMinViaHole("0.3mm/(0.4/0.45mm)")}
                              className="h-8"
                            >
                              0.3mm/(0.4/0.45mm)
                            </SelectButton>
                            <p className="mt-1.5 text-[11px] text-slate-500">
                              If we find smaller vias in your Gerber during review, the price may
                              change or you may need to update your Gerber file.
                            </p>
                          </div>
                        </div>

                        {/* Mark on PCB */}
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                          <div className="shrink-0 sm:w-40 text-sm font-medium text-slate-700 flex items-center">
                            Mark on PCB <InfoIcon text="Order serial number identification." />
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {["Remove Mark", "2D barcode (Serial Number)"].map((m) => (
                              <SelectButton
                                key={m}
                                selected={markOnPcb === m}
                                onClick={() => setMarkOnPcb(m)}
                                className="h-8"
                              >
                                {m}
                              </SelectButton>
                            ))}
                          </div>
                        </div>

                        {/* Electrical Test */}
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                          <div className="shrink-0 sm:w-40 text-sm font-medium text-slate-700 flex items-center">
                            Electrical Test{" "}
                            <InfoIcon text="Automated probe continuity and short test on every fabricated track." />
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {[
                              "Flying Probe Random Test",
                              "Flying Probe Fully Test",
                              "E-Test Fixture",
                            ].map((et) => (
                              <SelectButton
                                key={et}
                                selected={electricalTest === et}
                                onClick={() => setElectricalTest(et)}
                                className="h-8"
                              >
                                {et}
                              </SelectButton>
                            ))}
                          </div>
                        </div>

                        {/* Gold Fingers */}
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                          <div className="shrink-0 sm:w-40 text-sm font-medium text-slate-700 flex items-center">
                            Gold Fingers{" "}
                            <InfoIcon text="Edge connector gold plated contacts (e.g. PCIe, RAM cards)." />
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {["No", "Yes", "Yes, 45° bevel"].map((gf) => (
                              <SelectButton
                                key={gf}
                                selected={goldFingers === gf}
                                onClick={() => setGoldFingers(gf)}
                                className="h-8"
                              >
                                {gf}
                              </SelectButton>
                            ))}
                          </div>
                        </div>

                        {/* Castellated Holes */}
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                          <div className="shrink-0 sm:w-40 text-sm font-medium text-slate-700 flex items-center">
                            Castellated Holes{" "}
                            <InfoIcon text="Plated half-holes on board edges for surface mounting module on carrier board." />
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {["No", "Yes"].map((ch) => (
                              <SelectButton
                                key={ch}
                                selected={castellatedHoles === ch}
                                onClick={() => setCastellatedHoles(ch)}
                                className="h-8"
                              >
                                {ch}
                              </SelectButton>
                            ))}
                          </div>
                        </div>

                        <p className="pt-2 text-xs text-slate-500 border-t border-slate-100">
                          Need flex, Rogers, HDI, 8+ layers, heavy copper or blind slots? Contact us
                          for a manual quote.
                        </p>
                      </div>
                    )}
                  </div>

                  {/* 4. PCB ASSEMBLY (PCBA - TOGGLE SECTION - Screenshot 5 & 6) */}
                  <div
                    id="pcba-section"
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs scroll-mt-24"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-2xs">
                          <Cpu className="h-6 w-6" />
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-slate-900 sm:text-base">
                            PCB Assembly
                          </h3>
                          <p className="text-xs text-slate-500">
                            Assembly fee + component cost from your BOM
                          </p>
                        </div>
                      </div>

                      {/* Toggle Switch */}
                      <label className="relative inline-flex cursor-pointer items-center">
                        <input
                          type="checkbox"
                          checked={assemblyEnabled}
                          onChange={(e) => setAssemblyEnabled(e.target.checked)}
                          className="sr-only peer"
                        />
                        <div className="h-6 w-11 rounded-full bg-slate-200 peer-focus:outline-hidden peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#0052B4]"></div>
                      </label>
                    </div>

                    {/* Toggled ON View (Screenshot 6) */}
                    {assemblyEnabled && (
                      <div className="mt-5 pt-4 border-t border-slate-100 space-y-4">
                        {/* PCBA Type */}
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                          <div className="shrink-0 sm:w-40 text-sm font-medium text-slate-700 flex items-center">
                            PCBA Type{" "}
                            <InfoIcon text="Economic uses standard automated SMD lines; Standard handles complex fine-pitch & mixed BGA/TH." />
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {["Economic", "Standard"].map((t) => (
                              <SelectButton
                                key={t}
                                selected={pcbaType === t}
                                onClick={() => setPcbaType(t)}
                                className="h-8"
                              >
                                {t}
                              </SelectButton>
                            ))}
                          </div>
                        </div>

                        {/* Assembly Side */}
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                          <div className="shrink-0 sm:w-40 text-sm font-medium text-slate-700 flex items-center">
                            Assembly Side{" "}
                            <InfoIcon text="Side of PCB with surface mount components." />
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {["Top side", "Bottom side", "Both sides"].map((side) => (
                              <SelectButton
                                key={side}
                                selected={assemblySide === side}
                                onClick={() => setAssemblySide(side)}
                                className="h-8"
                              >
                                {side}
                              </SelectButton>
                            ))}
                          </div>
                        </div>

                        {/* PCBA Qty */}
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                          <div className="shrink-0 sm:w-40 text-sm font-medium text-slate-700 flex items-center">
                            PCBA Qty{" "}
                            <InfoIcon text="Quantity of fabricated boards to be populated with components." />
                          </div>
                          <div>
                            <Input
                              type="number"
                              min={1}
                              max={quantity}
                              value={pcbaQty}
                              onChange={(e) =>
                                setPcbaQty(
                                  Math.min(quantity, Math.max(1, Number(e.target.value) || 1)),
                                )
                              }
                              className="h-8 w-24 text-center text-xs"
                            />
                          </div>
                        </div>

                        {/* BOM File Upload Area (Screenshot 6) */}
                        <div className="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6 pt-1">
                          <div className="shrink-0 sm:w-40 pt-2 text-sm font-medium text-slate-700">
                            <div className="flex items-center">
                              BOM{" "}
                              <InfoIcon text="Bill of Materials: the list of parts on your board — designators (R1, C1…), quantity, part number and footprint. Accepted: .csv, .xlsx, .xls, .txt (KiCad, EasyEDA, Altium exports)." />
                            </div>
                            <div className="text-[11px] font-normal text-slate-500">
                              Bill of Materials
                            </div>
                          </div>
                          <div className="flex-1">
                            <input
                              ref={bomInputRef}
                              type="file"
                              accept=".xlsx,.xls,.csv,.txt"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                e.target.value = "";
                                if (f) handleFileUpload(f, "bom");
                              }}
                            />

                            {uploadingBom ? (
                              <div className="inline-flex items-center gap-2 text-xs text-slate-600">
                                <Loader2 className="h-4 w-4 animate-spin text-[#0052B4]" />
                                Uploading BOM file...
                              </div>
                            ) : bomFile ? (
                              <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs text-emerald-800">
                                <FileSpreadsheet className="h-4 w-4" />
                                <span className="font-semibold">{bomFile.name}</span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setBomFile(null);
                                    setBomLcscLines([]);
                                    setBomLcscWarnings([]);
                                    setBomRows([]);
                                  }}
                                  className="ml-2 text-rose-500 hover:text-rose-700"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ) : (
                              <div className="flex flex-wrap items-center gap-2">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => bomInputRef.current?.click()}
                                  className="h-8 border-[#0052B4] text-[#0052B4] hover:bg-blue-50 text-xs font-medium"
                                >
                                  <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5" />
                                  Add BOM file
                                </Button>
                                <button
                                  type="button"
                                  onClick={downloadSampleBom}
                                  className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-[#0052B4] underline underline-offset-2 transition"
                                >
                                  <Download className="h-3 w-3" /> Download Sample BOM (.csv)
                                </button>
                              </div>
                            )}
                            <BomPreview bomRows={bomRows} cplRows={cplRows} />
                            {bomRows.length > 0 && !lcscConfigured && !bomMatching ? (
                              <p className="mt-1 text-[10px] text-slate-500">
                                Part prices are checked by our team after you submit.
                              </p>
                            ) : null}
                            {lcscConfigured && (bomMatching || bomLcscLines.length > 0) && (
                              <BomLcscTable
                                className="mt-3"
                                lines={bomLcscLines}
                                loading={bomMatching}
                                lcscConfigured={lcscConfigured}
                                hint={bomLcscHint}
                                warnings={bomLcscWarnings}
                                rates={pricingRates}
                              />
                            )}
                          </div>
                        </div>

                        {/* CPL / Pick & Place Upload Area (Screenshot 6) */}
                        <div className="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6 pt-1">
                          <div className="shrink-0 sm:w-40 pt-2 text-sm font-medium text-slate-700">
                            <div className="flex items-center">
                              CPL{" "}
                              <InfoIcon text="Component Placement List (pick & place / centroid file): where each part sits on the board — designator, X and Y position, rotation and top/bottom side. Accepted: .csv, .txt, .pos, .xlsx (KiCad, EasyEDA, Altium exports)." />
                            </div>
                            <div className="text-[11px] font-normal text-slate-500">
                              Component placement (X, Y)
                            </div>
                          </div>
                          <div className="flex-1">
                            <input
                              ref={cplInputRef}
                              type="file"
                              accept=".csv,.txt,.pos,.xlsx,.xls"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                e.target.value = "";
                                if (f) handleFileUpload(f, "cpl");
                              }}
                            />

                            {uploadingCpl ? (
                              <div className="inline-flex items-center gap-2 text-xs text-slate-600">
                                <Loader2 className="h-4 w-4 animate-spin text-[#0052B4]" />
                                Uploading CPL file...
                              </div>
                            ) : cplFile ? (
                              <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs text-emerald-800">
                                <FileCode2 className="h-4 w-4" />
                                <span className="font-semibold">{cplFile.name}</span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCplFile(null);
                                    setCplRows([]);
                                    setCplParseWarnings([]);
                                  }}
                                  className="ml-2 text-rose-500 hover:text-rose-700"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ) : (
                              <div className="flex flex-wrap items-center gap-2">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => cplInputRef.current?.click()}
                                  className="h-8 border-[#0052B4] text-[#0052B4] hover:bg-blue-50 text-xs font-medium"
                                >
                                  <FileCode2 className="mr-1.5 h-3.5 w-3.5" />
                                  Add CPL file
                                </Button>
                                <button
                                  type="button"
                                  onClick={downloadSampleCpl}
                                  className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-[#0052B4] underline underline-offset-2 transition"
                                >
                                  <Download className="h-3 w-3" /> Download Sample CPL (.csv)
                                </button>
                              </div>
                            )}
                            <CplValidationReport
                              validation={bomCplValidation}
                              cplCount={cplRows.length}
                            />
                            {cplRows.length > 0 &&
                            gerberAnalysis &&
                            (gerberAnalysis.topSvg || gerberAnalysis.bottomSvg) ? (
                              <CplPlacementPreview
                                topSvg={gerberAnalysis.topSvg}
                                bottomSvg={gerberAnalysis.bottomSvg}
                                cplRows={cplRows}
                                bomRows={bomRows}
                              />
                            ) : cplRows.length > 0 ? (
                              <p className="mt-1 text-[11px] text-slate-500">
                                Upload your Gerber ZIP above to see the parts placed on the board.
                              </p>
                            ) : null}
                            {cplRows.length > 0 && !bomCplValidation ? (
                              <p className="mt-1 text-[11px] text-slate-500">
                                Read {cplRows.length} placements
                                {bomRows.length ? "" : " · add the BOM to cross-check them"}
                              </p>
                            ) : null}
                            {cplParseWarnings.length > 0 ? (
                              <p className="mt-1 text-[10px] text-amber-800">
                                {cplParseWarnings.join(" ")}
                              </p>
                            ) : null}
                            <p className="mt-1 text-[11px] text-slate-400">
                              Needed only to place the order
                            </p>
                          </div>
                        </div>

                        <p className="mt-2 rounded-lg bg-amber-50/70 p-2.5 text-[11px] text-amber-800 leading-relaxed border border-amber-200/60">
                          Assembly and component prices are estimates from current part prices; we
                          confirm the final price after checking your files. Parts without a part
                          number, out of stock or not found are sourced by us and quoted separately.
                        </p>
                      </div>
                    )}
                  </div>

                  {/* 5. STENCIL (TOGGLE SECTION - Screenshot 5 & 7) */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-500 text-white shadow-2xs">
                          <Grid className="h-6 w-6" />
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-slate-900 sm:text-base">Stencil</h3>
                          <p className="text-xs text-slate-500">Order together with your PCB</p>
                        </div>
                      </div>

                      {/* Toggle Switch */}
                      <label className="relative inline-flex cursor-pointer items-center">
                        <input
                          type="checkbox"
                          checked={stencilEnabled}
                          onChange={(e) => setStencilEnabled(e.target.checked)}
                          className="sr-only peer"
                        />
                        <div className="h-6 w-11 rounded-full bg-slate-200 peer-focus:outline-hidden peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#0052B4]"></div>
                      </label>
                    </div>

                    {/* Toggled ON View (Screenshot 7) */}
                    {stencilEnabled && (
                      <div className="mt-5 pt-4 border-t border-slate-100 space-y-4">
                        {/* Stencil Type */}
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                          <div className="shrink-0 sm:w-40 text-sm font-medium text-slate-700 flex items-center">
                            Stencil Type{" "}
                            <InfoIcon text="Non-framework (foil only) or Framework (mounted on rigid aluminum frame for stencil printer)." />
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {["Non-framework", "Framework"].map((st) => (
                              <SelectButton
                                key={st}
                                selected={stencilType === st}
                                onClick={() => setStencilType(st)}
                                className="h-8"
                              >
                                {st}
                              </SelectButton>
                            ))}
                          </div>
                        </div>

                        {/* Size */}
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                          <div className="shrink-0 sm:w-40 text-sm font-medium text-slate-700 flex items-center">
                            Size <InfoIcon text="Foil dimensions or frame dimensions." />
                          </div>
                          <div>
                            <select
                              value={stencilSize}
                              onChange={(e) => setStencilSize(e.target.value)}
                              className="h-8 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 shadow-2xs focus:border-[#0052B4] focus:outline-hidden"
                            >
                              <option value="Automatic (fits your board)">
                                Automatic (fits your board)
                              </option>
                              <option value="370 x 470 mm (Framed)">370 ? 470 mm (Framed)</option>
                              <option value="420 x 520 mm (Framed)">420 ? 520 mm (Framed)</option>
                              <option value="500 x 500 mm (Framed)">500 ? 500 mm (Framed)</option>
                            </select>
                          </div>
                        </div>

                        {/* Stencil Side */}
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                          <div className="shrink-0 sm:w-40 text-sm font-medium text-slate-700 flex items-center">
                            Stencil Side <InfoIcon text="Top layer paste or bottom layer paste." />
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {[
                              "Top",
                              "Bottom",
                              "Top + Bottom (on single stencil)",
                              "Top & Bottom (on separate stencils)",
                            ].map((side) => (
                              <SelectButton
                                key={side}
                                selected={stencilSide === side}
                                onClick={() => setStencilSide(side)}
                                className="h-8"
                              >
                                {side}
                              </SelectButton>
                            ))}
                          </div>
                        </div>

                        {/* Quantity */}
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                          <div className="shrink-0 sm:w-40 text-sm font-medium text-slate-700">
                            Quantity
                          </div>
                          <div>
                            <Input
                              type="number"
                              min={1}
                              max={20}
                              value={stencilQty}
                              onChange={(e) =>
                                setStencilQty(Math.max(1, Number(e.target.value) || 1))
                              }
                              className="h-8 w-20 text-center text-xs"
                            />
                          </div>
                        </div>

                        {/* Electropolishing */}
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                          <div className="shrink-0 sm:w-40 text-sm font-medium text-slate-700 flex items-center">
                            Electropolishing{" "}
                            <InfoIcon text="Smooth aperture walls for fine-pitch (0.4mm/0.5mm) BGA and 0201 chip paste release." />
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {["No", "Yes"].map((ep) => (
                              <SelectButton
                                key={ep}
                                selected={electropolishing === ep}
                                onClick={() => setElectropolishing(ep)}
                                className="h-8"
                              >
                                {ep}
                              </SelectButton>
                            ))}
                          </div>
                        </div>

                        {/* Fiducials */}
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                          <div className="shrink-0 sm:w-40 text-sm font-medium text-slate-700 flex items-center">
                            Fiducials{" "}
                            <InfoIcon text="Optical alignment marks for automatic stencil printers." />
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {["None", "Etched through", "Etched half"].map((fid) => (
                              <SelectButton
                                key={fid}
                                selected={fiducials === fid}
                                onClick={() => setFiducials(fid)}
                                className="h-8"
                              >
                                {fid}
                              </SelectButton>
                            ))}
                          </div>
                        </div>

                        {/* Purpose */}
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                          <div className="shrink-0 sm:w-40 text-sm font-medium text-slate-700 flex items-center">
                            Purpose{" "}
                            <InfoIcon text="Paste stencil or red glue dispenser stencil for wave solder." />
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {["Solder paste", "Red glue"].map((p) => (
                              <SelectButton
                                key={p}
                                selected={purpose === p}
                                onClick={() => setPurpose(p)}
                                className="h-8"
                              >
                                {p}
                              </SelectButton>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* RIGHT: CHARGE DETAILS (sticky sidebar) */}
              <div className="min-w-0 lg:col-span-4">
                <div className="sticky top-20 space-y-3">
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <h3 className="text-base font-bold text-slate-900">Charge Details</h3>
                      <span className="text-[11px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                        Instant PKR Quote
                      </span>
                    </div>

                    <div className="space-y-2 text-xs text-slate-600">
                      {gerberAnalysis ? (
                        <div className="rounded-lg bg-blue-50/80 border border-blue-100 px-3 py-2 text-[10px] text-slate-700">
                          <span className="font-semibold text-[#0052B4]">From Gerber:</span>{" "}
                          {gerberAnalysis.layerCount} layers · {gerberAnalysis.widthMm}×
                          {gerberAnalysis.lengthMm} mm · qty {quantity}
                        </div>
                      ) : null}
                      <div className="flex justify-between items-center py-1 border-b border-slate-50">
                        <span>PCB Manufacturing ({quantity} pcs)</span>
                        <span className="font-semibold text-slate-800">
                          Rs. {pcbCostPkr.toLocaleString()}
                        </span>
                      </div>

                      {assemblyEnabled && (
                        <div className="flex justify-between items-center py-1 border-b border-slate-50 text-emerald-700">
                          <span>
                            PCB Assembly ({pcbaQty} boards, {assemblySide})
                          </span>
                          <span className="font-semibold">
                            Rs. {assemblyCostPkr.toLocaleString()}
                          </span>
                        </div>
                      )}

                      {stencilEnabled && (
                        <div className="flex justify-between items-center py-1 border-b border-slate-50 text-indigo-700">
                          <span>SMT Stencil ({stencilType})</span>
                          <span className="font-semibold">
                            Rs. {stencilCostPkr.toLocaleString()}
                          </span>
                        </div>
                      )}

                      {shippingPkr > 0 ? (
                        <div className="flex justify-between items-center py-1 border-b border-slate-50 text-slate-600">
                          <span>Express handling</span>
                          <span className="font-semibold">Rs. {shippingPkr.toLocaleString()}</span>
                        </div>
                      ) : null}

                      <div className="flex justify-between items-center py-1 border-b border-slate-50 text-slate-500">
                        <span>Estimated Weight</span>
                        <span>~{weightKg} kg</span>
                      </div>

                      <div className="flex justify-between items-center py-1 text-slate-500">
                        <span>Turnkey Lead Time</span>
                        <span className="font-medium text-slate-700">7 - 10 Days (Pakistan)</span>
                      </div>
                    </div>

                    <div className="rounded-xl bg-slate-900 p-4 text-white">
                      <div className="text-[11px] font-medium text-slate-400">
                        Total Estimated Price
                      </div>
                      <div className="mt-1 flex items-baseline gap-1 text-2xl font-extrabold text-[#00A3E0] sm:text-3xl">
                        Rs. {totalPkr.toLocaleString()}
                        <span className="text-xs font-normal text-slate-400">PKR</span>
                      </div>
                      <div className="mt-1 text-[10px] text-slate-400">
                        Includes pre-production DFM check & GST invoice
                      </div>
                    </div>

                    {(assemblyEnabled || bomLcscLines.length > 0) && (
                      <PcbQuoteBreakdown
                        pcbCostPkr={pcbCostPkr}
                        assemblyCostPkr={assemblyCostPkr}
                        stencilCostPkr={stencilCostPkr}
                        lcscConfigured={lcscConfigured}
                        bomLines={bomLcscLines}
                        rates={pricingRates}
                      />
                    )}

                    <div className="space-y-2 pt-2">
                      <Button
                        onClick={() => setShowOrderModal(true)}
                        className="w-full h-11 bg-[#0052B4] hover:bg-[#004192] text-white font-bold rounded-xl text-sm shadow-md transition"
                      >
                        <Sparkles className="mr-1.5 h-4 w-4" />
                        Submit Order / Request Quote
                      </Button>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-3 text-[11px] text-slate-600 space-y-1.5 border border-slate-200/70">
                      <div className="font-semibold text-slate-800 text-xs mb-1">
                        Files Attached:
                      </div>
                      <div className="flex items-center gap-1.5">
                        <FileArchive
                          className={cn(
                            "h-3.5 w-3.5",
                            gerberFile ? "text-emerald-600" : "text-slate-400",
                          )}
                        />
                        <span>Gerber: {gerberFile ? gerberFile.name : "Not uploaded yet"}</span>
                      </div>
                      {assemblyEnabled && (
                        <>
                          <div className="flex items-center gap-1.5">
                            <FileSpreadsheet
                              className={cn(
                                "h-3.5 w-3.5",
                                bomFile ? "text-emerald-600" : "text-slate-400",
                              )}
                            />
                            <span>BOM: {bomFile ? bomFile.name : "Not uploaded yet"}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <FileCode2
                              className={cn(
                                "h-3.5 w-3.5",
                                cplFile ? "text-emerald-600" : "text-slate-400",
                              )}
                            />
                            <span>CPL: {cplFile ? cplFile.name : "Not uploaded yet"}</span>
                          </div>
                        </>
                      )}
                    </div>

                    <div className="space-y-2 pt-1 text-[11px] text-slate-500">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                        <span>100% E-test fixture & Flying probe verified</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Truck className="h-3.5 w-3.5 text-[#0052B4] shrink-0" />
                        <span>Express TCS/Leopard delivery all across Pakistan</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* VIEW 3: COMPONENT SOURCING & BOM PRICING */}
        {activeTab === "component_sourcing" && (
          <div className={cn(shellClass, !compactForm && "border-[#0052B4]/40")}>
            <ServiceQuoteLayout
              image={serviceImage("sourcing")}
              imageAlt="Component sourcing and BOM pricing – SmartZone"
              badge="Original BOM supply"
              highlights={[
                "Genuine parts from DigiKey, Mouser, LCSC and trusted distributors",
                "Alternatives for hard-to-find or out-of-stock parts",
                "Kitted and ready for your assembly line",
              ]}
              steps={["Upload BOM", "Quantity", "Contact", "Submit"]}
              activeStep={sourcingStep}
              summary={[
                { label: "BOM file", value: bomFile ? bomFile.name : "Not uploaded" },
                {
                  label: "Part lines",
                  value: bomRows.length
                    ? `${bomRows.length} lines · ${bomPartCount.toLocaleString()} parts per board`
                    : "—",
                },
                { label: "Quantity", value: sourcingQuantity },
                { label: "Suppliers", value: sourcingPreference },
              ]}
              priceLabel="Free BOM quote"
              priceNote="Quote within 24h with prices, stock and lead times"
              files={[{ label: "BOM", name: bomFile?.name ?? null }]}
              submitLabel="Submit BOM request"
              submitting={submittingOrder}
              onSubmit={requestServiceQuote}
              onWhatsApp={handleWhatsAppInquiry}
            >
              <QuoteStep
                n={1}
                title="Upload your BOM (parts list)"
                hint="Excel or CSV with designator, part number, footprint and quantity."
                done={Boolean(bomFile)}
              >
                <div className="mb-2 flex justify-end">
                  <button
                    type="button"
                    onClick={downloadSampleBom}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0052B4] underline underline-offset-2 hover:text-[#003d87]"
                  >
                    <Download className="h-3 w-3" /> Download sample BOM (.csv)
                  </button>
                </div>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => bomInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      bomInputRef.current?.click();
                    }
                  }}
                  className="cursor-pointer rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/60 p-6 text-center transition hover:border-[#0052B4] hover:bg-blue-50/30"
                >
                  <input
                    ref={bomInputRef}
                    type="file"
                    accept=".xlsx,.xls,.csv,.txt"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (f) handleFileUpload(f, "bom");
                    }}
                  />
                  {uploadingBom ? (
                    <div className="flex items-center justify-center gap-2 py-3 text-xs text-[#0052B4]">
                      <Loader2 className="h-5 w-5 animate-spin" /> Uploading and reading your BOM...
                    </div>
                  ) : bomFile ? (
                    <div className="flex items-center justify-between gap-3 px-2">
                      <div className="flex min-w-0 items-center gap-2.5 text-left text-xs font-semibold text-slate-800">
                        <FileSpreadsheet className="h-6 w-6 shrink-0 text-emerald-600" />
                        <div className="min-w-0">
                          <div className="truncate">{bomFile.name}</div>
                          <div className="text-[11px] font-normal text-slate-500">
                            {(bomFile.size / 1024).toFixed(1)} KB · {bomRows.length} part lines
                            found
                          </div>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={(e) => {
                          e.stopPropagation();
                          setBomFile(null);
                          setBomRows([]);
                          setBomLcscLines([]);
                          setBomLcscWarnings([]);
                        }}
                        className="h-8 text-xs text-rose-600"
                      >
                        Remove
                      </Button>
                    </div>
                  ) : (
                    <div className="py-2">
                      <FileSpreadsheet className="mx-auto mb-2 h-7 w-7 text-[#0052B4]" />
                      <span className="text-xs font-bold text-slate-800">
                        Click to upload your BOM (.xlsx, .xls, .csv)
                      </span>
                      <p className="mt-1 text-[11px] text-slate-500">
                        EasyEDA, KiCad, Altium and Excel exports all work
                      </p>
                    </div>
                  )}
                </div>
                <BomPreview bomRows={bomRows} />
              </QuoteStep>

              <QuoteStep
                n={2}
                title="How many boards' worth?"
                hint="We price every part for this many sets, plus a few spares for small parts."
                done={Boolean(bomFile && sourcingQuantity.trim())}
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <Label className="text-xs font-medium text-slate-700">Quantity (sets) *</Label>
                    <Input
                      value={sourcingQuantity}
                      onChange={(e) => setSourcingQuantity(e.target.value)}
                      placeholder="e.g. 50 sets, 100 sets, 500 sets"
                      className="mt-1 h-9 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-medium text-slate-700">
                      Preferred suppliers
                    </Label>
                    <Input
                      value={sourcingPreference}
                      onChange={(e) => setSourcingPreference(e.target.value)}
                      placeholder="e.g. DigiKey, Mouser, LCSC"
                      className="mt-1 h-9 text-xs"
                    />
                  </div>
                </div>
                <Label className="mt-4 block text-xs font-medium text-slate-700">
                  Notes / hard-to-find parts (optional)
                </Label>
                <textarea
                  rows={3}
                  value={clientNotes}
                  onChange={(e) => setClientNotes(e.target.value)}
                  placeholder="e.g. Please quote alternatives for out-of-stock microcontrollers..."
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-xs leading-relaxed focus:border-[#0052B4] focus:outline-hidden"
                />
              </QuoteStep>

              <QuoteStep
                n={3}
                title="Your contact details"
                hint="Press the submit button — a short form asks for your name, WhatsApp, email and city."
              >
                <Button
                  type="button"
                  onClick={requestServiceQuote}
                  className="h-10 rounded-xl bg-[#0052B4] px-5 text-sm font-bold text-white hover:bg-[#004192]"
                >
                  Continue to contact details
                </Button>
              </QuoteStep>
            </ServiceQuoteLayout>
          </div>
        )}

        {/* VIEW 4: EQUIPMENT SUPPLY QUOTE */}
        {activeTab === "equipment_supply" && (
          <div className={cn(shellClass, !compactForm && "border-[#0052B4]/40")}>
            <ServiceQuoteLayout
              image={serviceImage("equipment")}
              imageAlt="Production and lab equipment supply – SmartZone"
              badge="Production & lab tools"
              highlights={[
                "Soldering, reflow, pick-and-place and inspection equipment",
                "Oscilloscopes, power supplies and multimeters",
                "Supplied and installed in Pakistan",
              ]}
              steps={["Equipment", "Quantity & brand", "Spec sheet", "Contact", "Submit"]}
              activeStep={equipmentStep}
              summary={[
                { label: "Equipment", value: equipmentType },
                { label: "Brand / model", value: equipmentBrand },
                { label: "Quantity", value: equipmentQuantity.trim() || "Not entered yet" },
                {
                  label: "Requirements",
                  value: equipmentNotes.trim() ? "Written" : "—",
                },
              ]}
              priceLabel="Free equipment quote"
              priceNote="Supplied & installed — price confirmed by our team"
              files={[{ label: "Photo / spec", name: projectDocsFile?.name ?? null }]}
              submitLabel="Submit equipment request"
              submitting={submittingOrder}
              onSubmit={requestServiceQuote}
              onWhatsApp={handleWhatsAppInquiry}
            >
              <QuoteStep n={1} title="Which equipment do you need?" done>
                <div className="flex flex-wrap gap-2">
                  {[
                    "SMT Soldering & Rework Station",
                    "Digital Storage Oscilloscope",
                    "DC Power Supply (Variable)",
                    "Benchtop Digital Multimeter",
                    "Desktop Reflow Oven",
                    "Pick & Place Machine",
                    "PCB Inspection Microscope / Camera",
                  ].map((eq) => (
                    <SelectButton
                      key={eq}
                      selected={equipmentType === eq}
                      onClick={() => setEquipmentType(eq)}
                      className="h-8"
                    >
                      {eq}
                    </SelectButton>
                  ))}
                </div>
              </QuoteStep>

              <QuoteStep
                n={2}
                title="Quantity, brand and requirements"
                done={Boolean(equipmentQuantity.trim())}
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="equipment-qty" className="text-xs font-medium text-slate-700">
                      Quantity / units *
                    </Label>
                    <Input
                      id="equipment-qty"
                      value={equipmentQuantity}
                      onChange={(e) => setEquipmentQuantity(e.target.value)}
                      placeholder="e.g. 1 unit, 3 lab sets"
                      className="mt-1 h-9 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-medium text-slate-700">
                      Preferred brand / model
                    </Label>
                    <Input
                      value={equipmentBrand}
                      onChange={(e) => setEquipmentBrand(e.target.value)}
                      placeholder="e.g. UNI-T, Siglent, Rigol, Quick, Weller"
                      className="mt-1 h-9 text-xs"
                    />
                  </div>
                </div>
                <Label className="mt-4 block text-xs font-medium text-slate-700">
                  Specifications (optional)
                </Label>
                <textarea
                  rows={3}
                  value={equipmentNotes}
                  onChange={(e) => setEquipmentNotes(e.target.value)}
                  placeholder="e.g. 100 MHz 4-channel scope, 30V 5A supply, lab setup for 20 students..."
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-xs leading-relaxed focus:border-[#0052B4] focus:outline-hidden"
                />
              </QuoteStep>

              <QuoteStep
                n={3}
                title="Photo or spec sheet"
                hint="A product link screenshot, datasheet or photo of the model you want."
                done={Boolean(projectDocsFile)}
                optional
              >
                {projectDocsUpload(
                  "your file",
                  ".pdf,.png,.jpg,.jpeg",
                  "PDF, PNG or JPG · max 50 MB",
                )}
              </QuoteStep>

              <QuoteStep
                n={4}
                title="Your contact details"
                hint="Press the submit button — a short form asks for your name, WhatsApp, email and city."
              >
                <Button
                  type="button"
                  onClick={requestServiceQuote}
                  className="h-10 rounded-xl bg-[#0052B4] px-5 text-sm font-bold text-white hover:bg-[#004192]"
                >
                  Continue to contact details
                </Button>
              </QuoteStep>
            </ServiceQuoteLayout>
          </div>
        )}
      </div>

      {/* QUICK ORDER / QUOTE SUBMISSION MODAL */}
      {showOrderModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl animate-in fade-in-50 zoom-in-95">
            <button
              onClick={() => {
                setShowOrderModal(false);
                setOrderDone(false);
              }}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600"
            >
              <X className="h-5 w-5" />
            </button>

            {orderDone ? (
              <div className="py-6 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
                <h3 className="mt-4 text-xl font-bold text-slate-900">Quote Request Submitted!</h3>
                <p className="mt-2 text-xs text-slate-600 leading-relaxed max-w-sm mx-auto">
                  Thank you, <span className="font-semibold text-slate-800">{clientName}</span>.
                  Your request and files have been sent to SmartZone engineers. We will verify your
                  files and contact you within 2 hours.
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <Button
                    onClick={() => {
                      setShowOrderModal(false);
                      setOrderDone(false);
                    }}
                    className="bg-slate-900 text-white font-medium text-xs px-5 h-9"
                  >
                    Done
                  </Button>
                  <Button
                    onClick={handleWhatsAppInquiry}
                    className="bg-[#25D366] hover:bg-[#20BD5A] text-white font-medium text-xs px-5 h-9"
                  >
                    Track on WhatsApp
                  </Button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleFinalOrderSubmit} className="space-y-4">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    {activeTab === "fabrication"
                      ? "Submit PCB & Assembly Quote"
                      : activeTab === "project_design"
                        ? "Submit Project Design Request"
                        : activeTab === "component_sourcing"
                          ? "Submit BOM Sourcing Request"
                          : "Submit Equipment Supply Quote"}
                  </h3>
                  {activeTab === "fabrication" && (
                    <p className="text-xs text-slate-500">
                      Total Estimated:{" "}
                      <span className="font-bold text-[#0052B4]">
                        Rs. {totalPkr.toLocaleString()} PKR
                      </span>
                    </p>
                  )}
                </div>

                {gerberAnalysis && activeTab === "fabrication" ? (
                  <GerberPreviewStrip analysis={gerberAnalysis} />
                ) : null}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs text-slate-700">Full Name *</Label>
                    <Input
                      required
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      placeholder="e.g. Engr. Huzaifa"
                      className="mt-1 h-9 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-xs text-slate-700">WhatsApp / Phone *</Label>
                    <Input
                      required
                      value={clientPhone}
                      onChange={(e) => setClientPhone(e.target.value)}
                      placeholder="03xx xxxxxxx"
                      className="mt-1 h-9 text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs text-slate-700">Email Address *</Label>
                    <Input
                      type="email"
                      required
                      value={clientEmail}
                      onChange={(e) => setClientEmail(e.target.value)}
                      placeholder="huzaifa@example.com"
                      className="mt-1 h-9 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-xs text-slate-700">City *</Label>
                    <Input
                      required
                      value={clientCity}
                      onChange={(e) => setClientCity(e.target.value)}
                      placeholder="Islamabad / Lahore / Karachi"
                      className="mt-1 h-9 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <Label className="text-xs text-slate-700">
                    Project Notes / Instructions (Optional)
                  </Label>
                  <textarea
                    rows={2}
                    value={clientNotes}
                    onChange={(e) => setClientNotes(e.target.value)}
                    placeholder="e.g., Urgent delivery, specific part requirements, etc."
                    className="mt-1 w-full rounded-md border border-input bg-transparent px-3 py-2 text-xs shadow-2xs focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
                  />
                </div>

                <div className="rounded-lg bg-slate-50 p-2.5 text-[11px] text-slate-600 border border-slate-200/70">
                  <div className="font-semibold text-slate-800">Files to be submitted:</div>
                  {activeTab === "fabrication" && (
                    <>
                      <div>Gerber: {gerberFile ? gerberFile.name : "None (will email later)"}</div>
                      {assemblyEnabled && (
                        <>
                          <div>BOM: {bomFile ? bomFile.name : "None"}</div>
                          <div>CPL: {cplFile ? cplFile.name : "None"}</div>
                        </>
                      )}
                    </>
                  )}
                  {activeTab === "project_design" && (
                    <div>Attachment: {projectDocsFile ? projectDocsFile.name : "None"}</div>
                  )}
                  {activeTab === "component_sourcing" && (
                    <div>BOM: {bomFile ? bomFile.name : "None"}</div>
                  )}
                  {activeTab === "equipment_supply" && (
                    <div>Photo / spec: {projectDocsFile ? projectDocsFile.name : "None"}</div>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setShowOrderModal(false)}
                    className="h-9 text-xs"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={submittingOrder}
                    className="h-9 bg-[#0052B4] hover:bg-[#004192] text-white font-bold text-xs px-5 shadow-xs"
                  >
                    {submittingOrder ? (
                      <>
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> Submitting...
                      </>
                    ) : (
                      "Confirm & Send Request"
                    )}
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
