import { useState, useRef, useMemo, useEffect } from "react";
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
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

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

type Props = {
  onApplySpecs?: (specs: PcbSpecs) => void;
  whatsappPhone?: string;
  defaultTab?: "fabrication" | "project_design" | "component_sourcing";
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
  defaultTab = "fabrication",
}: Props) {
  // Tab State: which card is active/open
  const [activeTab, setActiveTab] = useState<"fabrication" | "project_design" | "component_sourcing">(defaultTab);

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

  // Files State
  const [gerberFile, setGerberFile] = useState<{ name: string; url: string; size: number } | null>(null);
  const [bomFile, setBomFile] = useState<{ name: string; url: string; size: number } | null>(null);
  const [cplFile, setCplFile] = useState<{ name: string; url: string; size: number } | null>(null);
  const [projectDocsFile, setProjectDocsFile] = useState<{ name: string; url: string; size: number } | null>(null);

  const [uploadingGerber, setUploadingGerber] = useState(false);
  const [uploadingBom, setUploadingBom] = useState(false);
  const [uploadingCpl, setUploadingCpl] = useState(false);
  const [uploadingProjectDocs, setUploadingProjectDocs] = useState(false);

  const gerberInputRef = useRef<HTMLInputElement>(null);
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
  const { pcbCostPkr, assemblyCostPkr, stencilCostPkr, totalPkr, weightKg } = useMemo(() => {
    // 1. PCB Base Fabrication
    const areaSqM = ((length || 100) * (width || 100)) / 1_000_000;
    const totalArea = areaSqM * quantity;

    let baseTooling = 1800;
    if (layers === 1) baseTooling = 1400;
    else if (layers === 2) baseTooling = 1900;
    else if (layers === 4) baseTooling = 4600;
    else if (layers >= 6) baseTooling = 9800;

    let layerRatePerSqM = 12000;
    if (layers === 1) layerRatePerSqM = 9000;
    else if (layers === 2) layerRatePerSqM = 12500;
    else if (layers === 4) layerRatePerSqM = 26000;
    else if (layers >= 6) layerRatePerSqM = 48000;

    let pcbFab = baseTooling + totalArea * layerRatePerSqM;

    // Finish adder
    if (surfaceFinish.includes("LeadFree")) pcbFab += 450;
    if (surfaceFinish.includes("ENIG")) pcbFab += Math.max(1200, totalArea * 4000);

    // Copper weight
    if (copperWeight === "2 oz") pcbFab *= 1.25;
    if (copperWeight === "2.5 oz" || copperWeight === "3.5 oz") pcbFab *= 1.5;

    // Castellated holes
    if (castellatedHoles === "Yes") pcbFab += 1200;

    // Minimum charge threshold
    const finalPcbCost = Math.round(Math.max(2400, pcbFab));

    // 2. PCB Assembly Cost
    let assemblyCost = 0;
    if (assemblyEnabled) {
      const pcbaSetup = pcbaType === "Economic" ? 3500 : 5500;
      const sideMultiplier = assemblySide === "Both sides" ? 1.7 : 1.0;
      const componentEstimateCost = pcbaQty * 400; // estimated placement & basic SMD passives
      assemblyCost = Math.round(pcbaSetup * sideMultiplier + componentEstimateCost);
    }

    // 3. Stencil Cost
    let stencilCost = 0;
    if (stencilEnabled) {
      stencilCost = stencilType === "Framework" ? 4800 : 2200;
      if (stencilSide.includes("Both") || stencilSide.includes("Top & Bottom")) stencilCost *= 1.6;
      stencilCost *= stencilQty || 1;
    }

    // Board Weight (standard 1.6mm FR4 ~3.8kg per sq meter)
    const boardWeight = Math.max(0.15, Math.round(totalArea * 3.8 * 10) / 10);

    return {
      pcbCostPkr: finalPcbCost,
      assemblyCostPkr: assemblyCost,
      stencilCostPkr: Math.round(stencilCost),
      totalPkr: finalPcbCost + assemblyCost + Math.round(stencilCost),
      weightKg: boardWeight,
    };
  }, [
    length,
    width,
    layers,
    quantity,
    surfaceFinish,
    copperWeight,
    castellatedHoles,
    assemblyEnabled,
    pcbaType,
    assemblySide,
    pcbaQty,
    stencilEnabled,
    stencilType,
    stencilSide,
    stencilQty,
  ]);

  // File Upload Handlers
  const handleFileUpload = async (
    file: File,
    type: "gerber" | "bom" | "cpl" | "project_docs",
  ) => {
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) {
      toast.error("File must be 50MB or smaller");
      return;
    }

    if (type === "gerber") setUploadingGerber(true);
    if (type === "bom") setUploadingBom(true);
    if (type === "cpl") setUploadingCpl(true);
    if (type === "project_docs") setUploadingProjectDocs(true);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/pcb-upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Upload failed");
      }

      const fileData = { name: file.name, url: data.url, size: file.size };

      if (type === "gerber") {
        setGerberFile(fileData);
        toast.success(`Gerber uploaded: ${file.name}`);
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
      toast.error(err.message || "Upload failed. Try again.");
    } finally {
      if (type === "gerber") setUploadingGerber(false);
      if (type === "bom") setUploadingBom(false);
      if (type === "cpl") setUploadingCpl(false);
      if (type === "project_docs") setUploadingProjectDocs(false);
    }
  };

  // Sample File Generators
  const downloadSampleBom = () => {
    const csvContent =
      "Designator,Qty,Manufacturer Part Number,Footprint,Description\n" +
      "R1,1,RC0805JR-0710KL,0805,10k Resistor 5%\n" +
      "C1,1,CL21B104KBCNNNC,0805,100nF Ceramic Cap 50V\n" +
      "U1,1,ESP32-WROOM-32E,SMD-38,Wi-Fi & Bluetooth MCU\n" +
      "D1,1,1N4148W,SOD-123,Fast Switching Diode\n";
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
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
    const csvContent =
      "Designator,Mid X,Mid Y,Rotation,Layer\n" +
      "R1,12.50,25.40,0,Top\n" +
      "C1,15.20,25.40,90,Top\n" +
      "U1,30.00,45.00,0,Top\n" +
      "D1,18.00,12.50,180,Top\n";
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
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

  // Switch card handler with smooth scroll to the opened section
  const handleCardClick = (tab: "fabrication" | "project_design" | "component_sourcing") => {
    setActiveTab(tab);
    if (tab === "component_sourcing") {
      setAssemblyEnabled(true);
    }
    setTimeout(() => {
      document.getElementById("open-quote-panel")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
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
    } else {
      text = `Hello SmartZone! I would like a quote for Component Sourcing & BOM Pricing:\n\n`;
      text += `- Sourcing Channel: ${sourcingPreference}\n`;
      text += `- Quantity: ${sourcingQuantity}\n`;
      if (bomFile) text += `- BOM File: ${bomFile.url} (${bomFile.name})\n`;
    }

    text += `\nPlease confirm technical feasibility and quotation. Thank you!`;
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
      } else {
        serviceTitle = "Component Sourcing";
        summaryMessage =
          `Component Sourcing Request:\n` +
          `- Channel: ${sourcingPreference}\n` +
          `- Target Quantity: ${sourcingQuantity}\n` +
          `- BOM File: ${bomFile ? `${bomFile.name} (${bomFile.url})` : "None"}\n` +
          `- Notes: ${clientNotes}`;
      }

      const res = await fetch("/api/inbox", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: clientName,
          email: clientEmail,
          phone: clientPhone,
          service: serviceTitle,
          quantity: activeTab === "fabrication" ? `${quantity} pcs (${length}x${width}mm)` : sourcingQuantity || "Project",
          budget: activeTab === "fabrication" ? `Rs. ${totalPkr.toLocaleString()}` : "Quotation Required",
          message: summaryMessage,
          city: clientCity,
          attachment_url: gerberFile?.url || bomFile?.url || cplFile?.url || projectDocsFile?.url || undefined,
          attachment_name: gerberFile?.name || bomFile?.name || cplFile?.name || projectDocsFile?.name || undefined,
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

  return (
    <div id="pcb-calculator" className="w-full scroll-mt-24">
      {/* 3 TOP SERVICE CARDS (Interactive Selectable Cards - Screenshot 1) */}
      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* Card 1: Complete Project Design */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => handleCardClick("project_design")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              handleCardClick("project_design");
            }
          }}
          className={cn(
            "group flex cursor-pointer flex-col justify-between rounded-2xl border p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-md text-left select-none",
            activeTab === "project_design"
              ? "border-purple-600 bg-purple-50/20 ring-2 ring-purple-600/30 shadow-md"
              : "border-slate-200/90 bg-white hover:border-slate-300",
          )}
        >
          <div>
            <div className="h-28 w-full overflow-hidden rounded-xl bg-gradient-to-br from-slate-900 to-[#0B192C] flex items-center justify-center p-3 relative">
              <CircuitBoard className="h-16 w-16 text-[#00A3E0]/70" />
              <span className="absolute bottom-2 right-2 rounded bg-black/60 px-2 py-0.5 text-[10px] text-white backdrop-blur-xs font-mono">
                Schematic & PCB
              </span>
              {activeTab === "project_design" && (
                <span className="absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full bg-purple-600 text-white shadow">
                  <Check className="h-3.5 w-3.5" />
                </span>
              )}
            </div>
            <div className="mt-4">
              <h3 className="text-lg font-bold text-slate-900">Complete Project Design</h3>
              <span className="mt-1 inline-block rounded-full bg-purple-100 px-2.5 py-0.5 text-[11px] font-semibold text-purple-700">
                Our core service
              </span>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                We turn your idea into a working design: schematic, PCB layout and production files.
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                  Schematic
                </span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                  PCB Layout
                </span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                  Prototype Testing
                </span>
              </div>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between text-xs font-bold text-purple-700 group-hover:text-purple-800">
            <span>{activeTab === "project_design" ? "Currently viewing design quote" : "Get a project quote"}</span>
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-purple-100 text-purple-700 transition group-hover:translate-x-0.5">
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </div>
        </div>

        {/* Card 2: Fabrication & Assembly (Core Default) */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => handleCardClick("fabrication")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              handleCardClick("fabrication");
            }
          }}
          className={cn(
            "group flex cursor-pointer flex-col justify-between rounded-2xl border p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-md text-left select-none",
            activeTab === "fabrication"
              ? "border-[#0052B4] bg-[#F0F7FF] ring-2 ring-[#0052B4]/40 shadow-md"
              : "border-slate-200/90 bg-white hover:border-slate-300",
          )}
        >
          <div>
            <div className="h-28 w-full overflow-hidden rounded-xl bg-gradient-to-br from-emerald-950 to-slate-900 flex items-center justify-center p-3 relative">
              <Cpu className="h-16 w-16 text-emerald-400/80" />
              <span className="absolute bottom-2 right-2 rounded bg-black/60 px-2 py-0.5 text-[10px] text-emerald-300 backdrop-blur-xs font-mono">
                1-48 Layers FR4
              </span>
              {activeTab === "fabrication" && (
                <span className="absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full bg-[#0052B4] text-white shadow">
                  <Check className="h-3.5 w-3.5" />
                </span>
              )}
            </div>
            <div className="mt-4">
              <h3 className="text-lg font-bold text-slate-900">Fabrication & Assembly</h3>
              <span className="mt-1 inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                Instant Turnkey Quote
              </span>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                PCB manufacturing and SMT assembly with an instant online price & 7-10 day delivery in Pakistan.
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                  1-48 layers
                </span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                  HDI / Flex
                </span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                  SMT Assembly
                </span>
              </div>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between text-xs font-bold text-[#0052B4] group-hover:text-[#003E8A]">
            <span>{activeTab === "fabrication" ? "Currently viewing PCB quote" : "Instant PCB price"}</span>
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-100 text-[#0052B4] transition group-hover:translate-x-0.5">
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </div>
        </div>

        {/* Card 3: Component Sourcing */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => handleCardClick("component_sourcing")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              handleCardClick("component_sourcing");
            }
          }}
          className={cn(
            "group flex cursor-pointer flex-col justify-between rounded-2xl border p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-md text-left select-none",
            activeTab === "component_sourcing"
              ? "border-indigo-600 bg-indigo-50/20 ring-2 ring-indigo-600/30 shadow-md"
              : "border-slate-200/90 bg-white hover:border-slate-300",
          )}
        >
          <div>
            <div className="h-28 w-full overflow-hidden rounded-xl bg-gradient-to-br from-slate-900 to-indigo-950 flex items-center justify-center p-3 relative">
              <Grid className="h-16 w-16 text-indigo-400/80" />
              <span className="absolute bottom-2 right-2 rounded bg-black/60 px-2 py-0.5 text-[10px] text-indigo-300 backdrop-blur-xs font-mono">
                100% Genuine BOM
              </span>
              {activeTab === "component_sourcing" && (
                <span className="absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-white shadow">
                  <Check className="h-3.5 w-3.5" />
                </span>
              )}
            </div>
            <div className="mt-4">
              <h3 className="text-lg font-bold text-slate-900">Component Sourcing</h3>
              <span className="mt-1 inline-block rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                Fair Market Pricing
              </span>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                Genuine parts at fair prices, priced online from your BOM list. Sourced from DigiKey, Mouser & LCSC.
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                  Genuine Parts
                </span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                  Hard-to-Find ICs
                </span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                  BOM Pricing
                </span>
              </div>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between text-xs font-bold text-indigo-700 group-hover:text-indigo-800">
            <span>{activeTab === "component_sourcing" ? "Currently viewing BOM pricing" : "Price my BOM"}</span>
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-100 text-indigo-700 transition group-hover:translate-x-0.5">
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </div>
        </div>
      </div>

      {/* DYNAMIC OPENED PANEL RIGHT UNDER THE CARDS */}
      <div id="open-quote-panel" className="scroll-mt-24">
        {/* VIEW 1: COMPLETE PROJECT DESIGN QUOTE */}
        {activeTab === "project_design" && (
          <div className="rounded-2xl border border-purple-200/90 bg-white p-6 shadow-sm mb-6 animate-in fade-in-50 duration-300">
            <div className="border-b border-slate-100 pb-4 mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">Complete Project Design Quote</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Turnkey engineering from concept to schematic, layout, firmware, and prototypes.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-purple-100 px-3 py-1 text-xs font-semibold text-purple-700">
                <Sparkles className="h-3.5 w-3.5" /> Hardware R&D Consultation
              </span>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-8">
                <div>
                  <Label className="text-xs font-medium text-slate-700">Project Scope Needed</Label>
                  <div className="mt-2 flex flex-wrap gap-2">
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
                        className="h-8"
                      >
                        {scope}
                      </SelectButton>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label className="text-xs font-medium text-slate-700">Target MCU / Controller</Label>
                    <Input
                      value={mcuPreference}
                      onChange={(e) => setMcuPreference(e.target.value)}
                      placeholder="e.g. ESP32, STM32, RP2040, PIC"
                      className="mt-1 h-9 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-medium text-slate-700">Enclosure / Board Dimensions</Label>
                    <Input
                      value={targetDimensions}
                      onChange={(e) => setTargetDimensions(e.target.value)}
                      placeholder="e.g. 80x50mm or enclosure model"
                      className="mt-1 h-9 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <Label className="text-xs font-medium text-slate-700">Functional Description & Requirements *</Label>
                  <textarea
                    rows={4}
                    value={projectNotes}
                    onChange={(e) => setProjectNotes(e.target.value)}
                    placeholder="Describe your device functionality, power inputs (12V/5V/Battery), communication interfaces (RS485, CAN, Wi-Fi, BLE, LoRa), sensors, and outputs..."
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-xs leading-relaxed focus:border-purple-600 focus:outline-hidden"
                  />
                </div>

                {/* Upload Specs / Sketch */}
                <div>
                  <Label className="text-xs font-medium text-slate-700">Upload Block Diagram / Sketch / Requirement PDF</Label>
                  <div
                    onClick={() => projectDocsInputRef.current?.click()}
                    className="mt-1 cursor-pointer rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/60 p-4 text-center hover:border-purple-600 hover:bg-purple-50/20 transition"
                  >
                    <input
                      ref={projectDocsInputRef}
                      type="file"
                      accept=".pdf,.zip,.rar,.png,.jpg,.jpeg"
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files?.[0]) handleFileUpload(e.target.files[0], "project_docs");
                      }}
                    />
                    {uploadingProjectDocs ? (
                      <div className="flex items-center justify-center gap-2 text-xs text-purple-700">
                        <Loader2 className="h-4 w-4 animate-spin" /> Uploading specification file...
                      </div>
                    ) : projectDocsFile ? (
                      <div className="flex items-center justify-between text-xs font-semibold text-purple-800">
                        <span>? {projectDocsFile.name} (Uploaded)</span>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={(e) => {
                            e.stopPropagation();
                            setProjectDocsFile(null);
                          }}
                          className="h-7 text-xs text-rose-600"
                        >
                          Remove
                        </Button>
                      </div>
                    ) : (
                      <div className="text-xs text-slate-500">
                        <Upload className="mx-auto h-5 w-5 text-purple-600 mb-1" />
                        Click to upload specification, block diagram or circuit sketch (PDF, ZIP, PNG max 50MB)
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Right Summary */}
              <div className="space-y-4 lg:col-span-4">
                <div className="rounded-xl border border-purple-100 bg-purple-50/40 p-4 text-xs text-purple-950 space-y-2.5">
                  <div className="font-bold text-sm text-purple-900">Hardware Engineering Deliverables:</div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-purple-600 shrink-0 mt-0.5" />
                    <span>Complete Altium / KiCAD schematic & source files</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-purple-600 shrink-0 mt-0.5" />
                    <span>Manufacturing Gerber, Drill, BOM & CPL files</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-purple-600 shrink-0 mt-0.5" />
                    <span>Pre-compliance DFM & signal integrity review</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-purple-600 shrink-0 mt-0.5" />
                    <span>Physical Prototype Assembly & Testing in Islamabad Lab</span>
                  </div>
                </div>

                <Button
                  onClick={() => setShowOrderModal(true)}
                  className="w-full h-11 bg-purple-700 hover:bg-purple-800 text-white font-bold rounded-xl text-sm shadow-md"
                >
                  <Sparkles className="mr-1.5 h-4 w-4" />
                  Request Project Quote
                </Button>

                <Button
                  onClick={handleWhatsAppInquiry}
                  className="w-full h-10 bg-[#25D366] hover:bg-[#20BD5A] text-white font-bold rounded-xl text-xs"
                >
                  <MessageCircle className="h-4 w-4 fill-current mr-1.5" />
                  Discuss with Lead Hardware Engineer
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* VIEW 2: ONLINE PCB QUOTE (Screenshots 2 to 7) */}
        {activeTab === "fabrication" && (
          <div id="online-quote" className="grid grid-cols-1 gap-6 lg:grid-cols-12 animate-in fade-in-50 duration-300">
            {/* LEFT 8 COLUMNS: ALL CONFIGURATION OPTIONS */}
            <div className="space-y-4 lg:col-span-8">
              {/* 1. GERBER FILE DROP ZONE (Screenshot 2) */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-base font-bold text-slate-900 sm:text-lg">Online PCB Quote</h2>
                  <span className="text-[11px] font-semibold text-[#0052B4] bg-blue-50 px-2.5 py-0.5 rounded-full">
                    Instant Online Pricing
                  </span>
                </div>

                <div
                  onClick={() => gerberInputRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (e.dataTransfer.files?.[0]) {
                      handleFileUpload(e.dataTransfer.files[0], "gerber");
                    }
                  }}
                  className={cn(
                    "cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition-all",
                    gerberFile
                      ? "border-emerald-400 bg-emerald-50/40"
                      : "border-slate-300 bg-slate-50/60 hover:border-[#0052B4] hover:bg-blue-50/20",
                  )}
                >
                  <input
                    ref={gerberInputRef}
                    type="file"
                    accept=".zip,.rar"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files?.[0]) handleFileUpload(e.target.files[0], "gerber");
                    }}
                  />

                  {uploadingGerber ? (
                    <div className="flex flex-col items-center justify-center py-2">
                      <Loader2 className="h-8 w-8 animate-spin text-[#0052B4]" />
                      <p className="mt-2 text-xs font-semibold text-slate-700">Uploading Gerber .ZIP...</p>
                    </div>
                  ) : gerberFile ? (
                    <div className="flex items-center justify-between px-2">
                      <div className="flex items-center gap-3 text-left">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
                          <FileArchive className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="text-xs font-bold text-slate-800">{gerberFile.name}</div>
                          <div className="text-[11px] text-slate-500">
                            {(gerberFile.size / 1024 / 1024).toFixed(2)} MB ? Ready for DFM Check
                          </div>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={(e) => {
                          e.stopPropagation();
                          setGerberFile(null);
                        }}
                        className="h-8 text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                      >
                        <X className="h-4 w-4 mr-1" /> Remove
                      </Button>
                    </div>
                  ) : (
                    <div>
                      <Button
                        type="button"
                        className="bg-[#0052B4] hover:bg-[#004192] text-white font-semibold rounded-lg text-sm px-5 py-2.5 inline-flex items-center gap-2 shadow-xs"
                      >
                        <Upload className="h-4 w-4" />
                        Add Gerber file
                      </Button>
                      <p className="mt-3 text-xs text-slate-500">
                        Drop your Gerber <span className="font-semibold text-slate-700">.zip</span> here · max 30 MB · board size and layers are detected automatically
                      </p>
                    </div>
                  )}
                </div>

                {/* BASE PARAMETERS (Screenshot 2) */}
                <div className="mt-6 space-y-4 pt-2 border-t border-slate-100">
                  {/* Base Material */}
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                    <div className="w-32 text-xs font-medium text-slate-700 flex items-center">
                      Base Material <InfoIcon text="FR-4 is standard glass-reinforced epoxy. Aluminum is ideal for high-power LED/drivers." />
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
                    <div className="w-32 text-xs font-medium text-slate-700 flex items-center">
                      Layers <InfoIcon text="Number of copper routing layers in your PCB." />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {[1, 2, 4, 6].map((l) => (
                        <SelectButton
                          key={l}
                          selected={layers === l}
                          onClick={() => setLayers(l)}
                          className="w-12 h-8"
                        >
                          {l}
                        </SelectButton>
                      ))}
                    </div>
                  </div>

                  {/* Dimensions */}
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                    <div className="w-32 text-xs font-medium text-slate-700 flex items-center">
                      Dimensions <InfoIcon text="Board outline length and width in millimeters." />
                    </div>
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        min={10}
                        max={600}
                        value={length}
                        onChange={(e) => setLength(Math.max(10, Number(e.target.value) || 10))}
                        className="h-8 w-24 text-center text-xs"
                        placeholder="Length"
                      />
                      <span className="text-slate-400 text-xs">?</span>
                      <Input
                        type="number"
                        min={10}
                        max={600}
                        value={width}
                        onChange={(e) => setWidth(Math.max(10, Number(e.target.value) || 10))}
                        className="h-8 w-24 text-center text-xs"
                        placeholder="Width"
                      />
                      <span className="text-xs text-slate-500 font-medium ml-1">mm</span>
                    </div>
                  </div>

                  {/* PCB Qty */}
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                    <div className="w-32 text-xs font-medium text-slate-700 flex items-center">
                      PCB Qty <InfoIcon text="Total board quantity to manufacture." />
                    </div>
                    <div>
                      <select
                        value={quantity}
                        onChange={(e) => setQuantity(Number(e.target.value))}
                        className="h-8 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 shadow-2xs focus:border-[#0052B4] focus:outline-hidden"
                      >
                        {[5, 10, 15, 20, 25, 30, 50, 75, 100, 150, 200, 250, 500, 1000].map((q) => (
                          <option key={q} value={q}>
                            {q} pcs
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              {/* 2. PCB SPECIFICATIONS (ACCORDION - Screenshot 3) */}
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
                      <div className="w-32 text-xs font-medium text-slate-700 flex items-center">
                        Different Design <InfoIcon text="How many individual PCB designs are panelized together." />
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
                      <div className="w-32 text-xs font-medium text-slate-700 flex items-center">
                        Delivery Format <InfoIcon text="Supplied as single individual cut boards or panelized with v-cuts/tabs." />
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
                      <div className="w-32 text-xs font-medium text-slate-700 flex items-center">
                        PCB Thickness <InfoIcon text="Total board thickness. Standard is 1.6mm." />
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {["0.4mm", "0.6mm", "0.8mm", "1.0mm", "1.2mm", "1.6mm", "2.0mm"].map((th) => (
                          <SelectButton
                            key={th}
                            selected={thickness === th}
                            onClick={() => setThickness(th)}
                            className="h-8"
                          >
                            {th}
                          </SelectButton>
                        ))}
                      </div>
                    </div>

                    {/* PCB Color (Color circles) */}
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                      <div className="w-32 text-xs font-medium text-slate-700 flex items-center">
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
                      <div className="w-32 text-xs font-medium text-slate-700 flex items-center">
                        Silkscreen <InfoIcon text="Color for text annotations, logos, and component pin indicators." />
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
                                ss === "White" ? "bg-white border-slate-300" : "bg-black border-black",
                              )}
                            />
                            {ss}
                          </SelectButton>
                        ))}
                      </div>
                    </div>

                    {/* Material Type */}
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                      <div className="w-32 text-xs font-medium text-slate-700 flex items-center">
                        Material Type <InfoIcon text="Glass transition temperature (Tg). TG140 is standard high quality." />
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
                      <div className="w-32 text-xs font-medium text-slate-700 flex items-center">
                        Surface Finish <InfoIcon text="Copper pad protection: HASL lead/leadfree, ENIG gold plating, or OSP." />
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {["OSP", "HASL(with lead)", "LeadFree HASL", "ENIG (Gold plating)"].map((fin) => (
                          <SelectButton
                            key={fin}
                            selected={surfaceFinish === fin}
                            onClick={() => setSurfaceFinish(fin)}
                            className="h-8"
                          >
                            {fin}
                          </SelectButton>
                        ))}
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
                      <div className="w-36 text-xs font-medium text-slate-700 flex items-center">
                        Outer Copper Weight <InfoIcon text="1 oz is standard (~35um). 2 oz is used for high current power tracks." />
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
                      <div className="w-36 text-xs font-medium text-slate-700 flex items-center">
                        Via Covering <InfoIcon text="Tented vias are covered by solder mask." />
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {["Tented", "Untented", "Plugged", "Epoxy Filled & Capped"].map((vc) => (
                          <SelectButton
                            key={vc}
                            selected={viaCovering === vc}
                            onClick={() => setViaCovering(vc)}
                            className="h-8"
                          >
                            {vc}
                          </SelectButton>
                        ))}
                      </div>
                    </div>

                    {/* Min via hole size/diameter */}
                    <div className="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6">
                      <div className="w-36 text-xs font-medium text-slate-700 flex items-center pt-1">
                        Min via hole size <InfoIcon text="Smallest via hole diameter in your board." />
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
                          If we find smaller vias in your Gerber during review, the price may change or you may need to update your Gerber file.
                        </p>
                      </div>
                    </div>

                    {/* Mark on PCB */}
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                      <div className="w-36 text-xs font-medium text-slate-700 flex items-center">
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
                      <div className="w-36 text-xs font-medium text-slate-700 flex items-center">
                        Electrical Test <InfoIcon text="Automated probe continuity and short test on every fabricated track." />
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {["Flying Probe Random Test", "Flying Probe Fully Test", "E-Test Fixture"].map((et) => (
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
                      <div className="w-36 text-xs font-medium text-slate-700 flex items-center">
                        Gold Fingers <InfoIcon text="Edge connector gold plated contacts (e.g. PCIe, RAM cards)." />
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
                      <div className="w-36 text-xs font-medium text-slate-700 flex items-center">
                        Castellated Holes <InfoIcon text="Plated half-holes on board edges for surface mounting module on carrier board." />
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
                      Need flex, Rogers, HDI, 8+ layers, heavy copper or blind slots? Contact us for a manual quote.
                    </p>
                  </div>
                )}
              </div>

              {/* 4. PCB ASSEMBLY (PCBA - TOGGLE SECTION - Screenshot 5 & 6) */}
              <div id="pcba-section" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs scroll-mt-24">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-2xs">
                      <Cpu className="h-6 w-6" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 sm:text-base">PCB Assembly</h3>
                      <p className="text-xs text-slate-500">Assembly fee + component cost from your BOM</p>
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
                      <div className="w-36 text-xs font-medium text-slate-700 flex items-center">
                        PCBA Type <InfoIcon text="Economic uses standard automated SMD lines; Standard handles complex fine-pitch & mixed BGA/TH." />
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
                      <div className="w-36 text-xs font-medium text-slate-700 flex items-center">
                        Assembly Side <InfoIcon text="Side of PCB with surface mount components." />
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
                      <div className="w-36 text-xs font-medium text-slate-700 flex items-center">
                        PCBA Qty <InfoIcon text="Quantity of fabricated boards to be populated with components." />
                      </div>
                      <div>
                        <Input
                          type="number"
                          min={1}
                          max={quantity}
                          value={pcbaQty}
                          onChange={(e) => setPcbaQty(Math.min(quantity, Math.max(1, Number(e.target.value) || 1)))}
                          className="h-8 w-24 text-center text-xs"
                        />
                      </div>
                    </div>

                    {/* BOM File Upload Area (Screenshot 6) */}
                    <div className="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6 pt-1">
                      <div className="w-36 text-xs font-medium text-slate-700 flex items-center pt-2">
                        BOM <InfoIcon text="Bill of Materials with Designators, Part numbers, and Footprints (.xlsx, .csv)" />
                      </div>
                      <div className="flex-1">
                        <input
                          ref={bomInputRef}
                          type="file"
                          accept=".xlsx,.xls,.csv"
                          className="hidden"
                          onChange={(e) => {
                            if (e.target.files?.[0]) handleFileUpload(e.target.files[0], "bom");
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
                              onClick={() => setBomFile(null)}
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
                      </div>
                    </div>

                    {/* CPL / Pick & Place Upload Area (Screenshot 6) */}
                    <div className="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6 pt-1">
                      <div className="w-36 text-xs font-medium text-slate-700 flex items-center pt-2">
                        CPL / Pick & Place <InfoIcon text="Centroid component placement file with X, Y coordinates and rotation angles." />
                      </div>
                      <div className="flex-1">
                        <input
                          ref={cplInputRef}
                          type="file"
                          accept=".csv,.xlsx,.txt"
                          className="hidden"
                          onChange={(e) => {
                            if (e.target.files?.[0]) handleFileUpload(e.target.files[0], "cpl");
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
                              onClick={() => setCplFile(null)}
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
                        <p className="mt-1 text-[11px] text-slate-400">Needed only to place the order</p>
                      </div>
                    </div>

                    <p className="mt-2 rounded-lg bg-amber-50/70 p-2.5 text-[11px] text-amber-800 leading-relaxed border border-amber-200/60">
                      Assembly and component prices are estimates from current part prices; we confirm the final price after checking your files. Parts without a part number, out of stock or not found are sourced by us and quoted separately.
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
                      <div className="w-36 text-xs font-medium text-slate-700 flex items-center">
                        Stencil Type <InfoIcon text="Non-framework (foil only) or Framework (mounted on rigid aluminum frame for stencil printer)." />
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
                      <div className="w-36 text-xs font-medium text-slate-700 flex items-center">
                        Size <InfoIcon text="Foil dimensions or frame dimensions." />
                      </div>
                      <div>
                        <select
                          value={stencilSize}
                          onChange={(e) => setStencilSize(e.target.value)}
                          className="h-8 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 shadow-2xs focus:border-[#0052B4] focus:outline-hidden"
                        >
                          <option value="Automatic (fits your board)">Automatic (fits your board)</option>
                          <option value="370 x 470 mm (Framed)">370 ? 470 mm (Framed)</option>
                          <option value="420 x 520 mm (Framed)">420 ? 520 mm (Framed)</option>
                          <option value="500 x 500 mm (Framed)">500 ? 500 mm (Framed)</option>
                        </select>
                      </div>
                    </div>

                    {/* Stencil Side */}
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                      <div className="w-36 text-xs font-medium text-slate-700 flex items-center">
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
                      <div className="w-36 text-xs font-medium text-slate-700">Quantity</div>
                      <div>
                        <Input
                          type="number"
                          min={1}
                          max={20}
                          value={stencilQty}
                          onChange={(e) => setStencilQty(Math.max(1, Number(e.target.value) || 1))}
                          className="h-8 w-20 text-center text-xs"
                        />
                      </div>
                    </div>

                    {/* Electropolishing */}
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                      <div className="w-36 text-xs font-medium text-slate-700 flex items-center">
                        Electropolishing <InfoIcon text="Smooth aperture walls for fine-pitch (0.4mm/0.5mm) BGA and 0201 chip paste release." />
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
                      <div className="w-36 text-xs font-medium text-slate-700 flex items-center">
                        Fiducials <InfoIcon text="Optical alignment marks for automatic stencil printers." />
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
                      <div className="w-36 text-xs font-medium text-slate-700 flex items-center">
                        Purpose <InfoIcon text="Paste stencil or red glue dispenser stencil for wave solder." />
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

            {/* RIGHT 4 COLUMNS: STICKY CHARGE DETAILS (Screenshots 2-7) */}
            <div className="lg:col-span-4">
              <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="text-base font-bold text-slate-900">Charge Details</h3>
                  <span className="text-[11px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                    Instant PKR Quote
                  </span>
                </div>

                {/* Price Breakdown */}
                <div className="space-y-2 text-xs text-slate-600">
                  <div className="flex justify-between items-center py-1 border-b border-slate-50">
                    <span>PCB Manufacturing ({quantity} pcs)</span>
                    <span className="font-semibold text-slate-800">Rs. {pcbCostPkr.toLocaleString()}</span>
                  </div>

                  {assemblyEnabled && (
                    <div className="flex justify-between items-center py-1 border-b border-slate-50 text-emerald-700">
                      <span>PCB Assembly ({pcbaQty} boards, {assemblySide})</span>
                      <span className="font-semibold">Rs. {assemblyCostPkr.toLocaleString()}</span>
                    </div>
                  )}

                  {stencilEnabled && (
                    <div className="flex justify-between items-center py-1 border-b border-slate-50 text-indigo-700">
                      <span>SMT Stencil ({stencilType})</span>
                      <span className="font-semibold">Rs. {stencilCostPkr.toLocaleString()}</span>
                    </div>
                  )}

                  <div className="flex justify-between items-center py-1 border-b border-slate-50 text-slate-500">
                    <span>Estimated Weight</span>
                    <span>~{weightKg} kg</span>
                  </div>

                  <div className="flex justify-between items-center py-1 text-slate-500">
                    <span>Turnkey Lead Time</span>
                    <span className="font-medium text-slate-700">7 - 10 Days (Pakistan)</span>
                  </div>
                </div>

                {/* Total Card */}
                <div className="rounded-xl bg-slate-900 p-4 text-white">
                  <div className="text-[11px] font-medium text-slate-400">Total Estimated Price</div>
                  <div className="mt-1 flex items-baseline gap-1 text-2xl font-extrabold text-[#00A3E0] sm:text-3xl">
                    Rs. {totalPkr.toLocaleString()}
                    <span className="text-xs font-normal text-slate-400">PKR</span>
                  </div>
                  <div className="mt-1 text-[10px] text-slate-400">
                    Includes pre-production DFM check & GST invoice
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="space-y-2 pt-2">
                  <Button
                    onClick={() => setShowOrderModal(true)}
                    className="w-full h-11 bg-[#0052B4] hover:bg-[#004192] text-white font-bold rounded-xl text-sm shadow-md transition"
                  >
                    <Sparkles className="mr-1.5 h-4 w-4" />
                    Submit Order / Request Quote
                  </Button>

                  <Button
                    onClick={handleWhatsAppInquiry}
                    className="w-full h-10 bg-[#25D366] hover:bg-[#20BD5A] text-white font-bold rounded-xl text-xs transition inline-flex items-center justify-center gap-1.5 shadow-2xs"
                  >
                    <MessageCircle className="h-4 w-4 fill-current shrink-0" />
                    Order on WhatsApp with Specs
                  </Button>
                </div>

                {/* Files Uploaded Summary */}
                <div className="rounded-xl bg-slate-50 p-3 text-[11px] text-slate-600 space-y-1.5 border border-slate-200/70">
                  <div className="font-semibold text-slate-800 text-xs mb-1">Files Attached:</div>
                  <div className="flex items-center gap-1.5">
                    <FileArchive className={cn("h-3.5 w-3.5", gerberFile ? "text-emerald-600" : "text-slate-400")} />
                    <span>Gerber: {gerberFile ? gerberFile.name : "Not uploaded yet"}</span>
                  </div>
                  {assemblyEnabled && (
                    <>
                      <div className="flex items-center gap-1.5">
                        <FileSpreadsheet className={cn("h-3.5 w-3.5", bomFile ? "text-emerald-600" : "text-slate-400")} />
                        <span>BOM: {bomFile ? bomFile.name : "Not uploaded yet"}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <FileCode2 className={cn("h-3.5 w-3.5", cplFile ? "text-emerald-600" : "text-slate-400")} />
                        <span>CPL: {cplFile ? cplFile.name : "Not uploaded yet"}</span>
                      </div>
                    </>
                  )}
                </div>

                {/* Assurances */}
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
        )}

        {/* VIEW 3: COMPONENT SOURCING & BOM PRICING */}
        {activeTab === "component_sourcing" && (
          <div className="rounded-2xl border border-indigo-200/90 bg-white p-6 shadow-sm mb-6 animate-in fade-in-50 duration-300">
            <div className="border-b border-slate-100 pb-4 mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">Component Sourcing & BOM Pricing</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Upload your Excel/CSV Bill of Materials for direct pricing from DigiKey, Mouser, LCSC, and verified distributors.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-700">
                <PackageSearch className="h-3.5 w-3.5" /> 100% Genuine Guarantee
              </span>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-8">
                {/* BOM File Drop */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <Label className="text-xs font-medium text-slate-700">Upload Bill of Materials (BOM) *</Label>
                    <button
                      type="button"
                      onClick={downloadSampleBom}
                      className="inline-flex items-center gap-1 text-[11px] text-indigo-600 hover:text-indigo-800 underline underline-offset-2"
                    >
                      <Download className="h-3 w-3" /> Download Sample BOM Template (.csv)
                    </button>
                  </div>
                  <div
                    onClick={() => bomInputRef.current?.click()}
                    className="cursor-pointer rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/60 p-6 text-center hover:border-indigo-600 hover:bg-indigo-50/20 transition"
                  >
                    <input
                      ref={bomInputRef}
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files?.[0]) handleFileUpload(e.target.files[0], "bom");
                      }}
                    />
                    {uploadingBom ? (
                      <div className="flex items-center justify-center gap-2 text-xs text-indigo-700 py-3">
                        <Loader2 className="h-5 w-5 animate-spin" /> Uploading and parsing BOM...
                      </div>
                    ) : bomFile ? (
                      <div className="flex items-center justify-between px-2">
                        <div className="flex items-center gap-2.5 text-left text-xs font-semibold text-indigo-800">
                          <FileSpreadsheet className="h-6 w-6 text-indigo-600" />
                          <div>
                            <div>{bomFile.name}</div>
                            <div className="text-[11px] font-normal text-slate-500">{(bomFile.size / 1024).toFixed(1)} KB ? Ready for sourcing quotation</div>
                          </div>
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={(e) => {
                            e.stopPropagation();
                            setBomFile(null);
                          }}
                          className="h-8 text-xs text-rose-600"
                        >
                          Remove
                        </Button>
                      </div>
                    ) : (
                      <div className="py-2">
                        <FileSpreadsheet className="mx-auto h-7 w-7 text-indigo-600 mb-2" />
                        <span className="text-xs font-bold text-slate-800">Click to upload your BOM (.xlsx, .xls, .csv)</span>
                        <p className="mt-1 text-[11px] text-slate-500">Include Designator, Part Number, Footprint, and Quantity</p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label className="text-xs font-medium text-slate-700">Target Assembly Quantity</Label>
                    <Input
                      value={sourcingQuantity}
                      onChange={(e) => setSourcingQuantity(e.target.value)}
                      placeholder="e.g. 50 sets, 100 sets, 500 sets"
                      className="mt-1 h-9 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-medium text-slate-700">Preferred Suppliers</Label>
                    <Input
                      value={sourcingPreference}
                      onChange={(e) => setSourcingPreference(e.target.value)}
                      placeholder="e.g. DigiKey, Mouser, LCSC"
                      className="mt-1 h-9 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <Label className="text-xs font-medium text-slate-700">Special Sourcing Notes / Hard-to-Find ICs</Label>
                  <textarea
                    rows={3}
                    value={clientNotes}
                    onChange={(e) => setClientNotes(e.target.value)}
                    placeholder="e.g. Please quote alternatives for out-of-stock microcontrollers, or let us know if any parts have long lead times..."
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-xs leading-relaxed focus:border-indigo-600 focus:outline-hidden"
                  />
                </div>
              </div>

              {/* Right Summary */}
              <div className="space-y-4 lg:col-span-4">
                <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-4 text-xs text-indigo-950 space-y-2.5">
                  <div className="font-bold text-sm text-indigo-900">Component Procurement Benefits:</div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
                    <span>Anti-counterfeit verification with certificate of conformance</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
                    <span>Direct import from authorized distributors with customs handling</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
                    <span>Fair market BOM pricing in PKR with zero hidden clearance fees</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
                    <span>Seamless integration with our SMT Pick-and-Place line</span>
                  </div>
                </div>

                <Button
                  onClick={() => setShowOrderModal(true)}
                  className="w-full h-11 bg-indigo-700 hover:bg-indigo-800 text-white font-bold rounded-xl text-sm shadow-md"
                >
                  <Sparkles className="mr-1.5 h-4 w-4" />
                  Request BOM Pricing Quote
                </Button>

                <Button
                  onClick={handleWhatsAppInquiry}
                  className="w-full h-10 bg-[#25D366] hover:bg-[#20BD5A] text-white font-bold rounded-xl text-xs"
                >
                  <MessageCircle className="h-4 w-4 fill-current mr-1.5" />
                  Send BOM on WhatsApp
                </Button>
              </div>
            </div>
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
                  Thank you, <span className="font-semibold text-slate-800">{clientName}</span>. Your request and files have been sent to SmartZone engineers. We will verify your files and contact you within 2 hours.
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
                      : "Submit BOM Sourcing Request"}
                  </h3>
                  {activeTab === "fabrication" && (
                    <p className="text-xs text-slate-500">
                      Total Estimated: <span className="font-bold text-[#0052B4]">Rs. {totalPkr.toLocaleString()} PKR</span>
                    </p>
                  )}
                </div>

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
                  <Label className="text-xs text-slate-700">Project Notes / Instructions (Optional)</Label>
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
                      <div>? Gerber: {gerberFile ? gerberFile.name : "None (will email later)"}</div>
                      {assemblyEnabled && (
                        <>
                          <div>? BOM: {bomFile ? bomFile.name : "None"}</div>
                          <div>? CPL: {cplFile ? cplFile.name : "None"}</div>
                        </>
                      )}
                    </>
                  )}
                  {activeTab === "project_design" && (
                    <div>? Attachment: {projectDocsFile ? projectDocsFile.name : "None"}</div>
                  )}
                  {activeTab === "component_sourcing" && (
                    <div>? BOM: {bomFile ? bomFile.name : "None"}</div>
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
