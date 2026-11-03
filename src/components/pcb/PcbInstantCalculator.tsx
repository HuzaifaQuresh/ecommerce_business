import { useState, useId } from "react";
import {
  Cpu,
  Layers,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  HelpCircle,
  FileArchive,
  Clock,
  ShieldCheck,
  Zap,
  MessageCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type PcbSpecs = {
  length: number;
  width: number;
  layers: number;
  quantity: number;
  thickness: string;
  solderMask: string;
  surfaceFinish: string;
  speed: "standard" | "express";
  estimatedPkrMin: number;
  estimatedPkrMax: number;
  unitPkr: number;
};

type Props = {
  onApplySpecs?: (specs: PcbSpecs) => void;
  whatsappPhone?: string;
};

const PRESET_SIZES = [
  { label: "50 × 50 mm", l: 50, w: 50 },
  { label: "100 × 100 mm (Std)", l: 100, w: 100 },
  { label: "100 × 150 mm", l: 100, w: 150 },
  { label: "150 × 200 mm", l: 150, w: 200 },
];

const QUANTITIES = [5, 10, 25, 50, 100];
const LAYERS = [
  { val: 1, label: "1 Layer", desc: "Single-sided" },
  { val: 2, label: "2 Layers", desc: "Standard FR4 (Most Popular)" },
  { val: 4, label: "4 Layers", desc: "Multi-layer High Density" },
];

const COLORS = [
  { name: "Green", bg: "#15803d", border: "#166534" },
  { name: "Matte Black", bg: "#1e293b", border: "#0f172a" },
  { name: "Blue", bg: "#1d4ed8", border: "#1e40af" },
  { name: "Red", bg: "#b91c1c", border: "#991b1b" },
  { name: "White", bg: "#f8fafc", border: "#cbd5e1", textDark: true },
];

const FINISHES = [
  { id: "hasl_lead", label: "HASL (Lead)", desc: "Economical & Easy Solder" },
  { id: "hasl_leadfree", label: "HASL (Lead-Free)", desc: "RoHS Compliant" },
  { id: "enig", label: "ENIG (Gold Plating)", desc: "Fine Pitch SMD & High-Rel" },
];

export function PcbInstantCalculator({ onApplySpecs, whatsappPhone = "923145480280" }: Props) {
  const [length, setLength] = useState(100);
  const [width, setWidth] = useState(100);
  const [layers, setLayers] = useState(2);
  const [quantity, setQuantity] = useState(10);
  const [thickness, setThickness] = useState("1.6");
  const [solderMask, setSolderMask] = useState("Green");
  const [surfaceFinish, setSurfaceFinish] = useState("hasl_leadfree");
  const [speed, setSpeed] = useState<"standard" | "express">("standard");
  const [showGerberHelp, setShowGerberHelp] = useState(false);

  // Ballpark Pricing Algorithm in PKR calibrated for Pakistani fabrication & rapid prototyping
  // Base tooling & film photoplot setup
  const baseTooling = layers === 1 ? 1400 : layers === 2 ? 1800 : 4200;
  
  // Area in sq cm
  const areaCm2 = (length * width) / 100;
  
  // Unit rate per board depending on area and layers
  const areaRate = areaCm2 * (layers === 1 ? 0.35 : layers === 2 ? 0.55 : 1.4);
  const baseBoardCost = Math.max(areaRate * quantity, 1000);
  
  // Finish adjustment
  const finishSurcharge = surfaceFinish === "enig" ? 800 + quantity * 40 : surfaceFinish === "hasl_leadfree" ? 200 : 0;
  
  // Color adjustment (standard green has zero surcharge)
  const colorSurcharge = solderMask !== "Green" ? 300 : 0;
  
  // Speed multiplier
  const speedMultiplier = speed === "express" ? 1.35 : 1.0;
  
  const rawTotal = (baseTooling + baseBoardCost + finishSurcharge + colorSurcharge) * speedMultiplier;
  
  // Rounded ranges
  const minEst = Math.round((rawTotal * 0.95) / 50) * 50;
  const maxEst = Math.round((rawTotal * 1.08) / 50) * 50;
  const unitEst = Math.round(minEst / quantity);

  const currentSpecs: PcbSpecs = {
    length,
    width,
    layers,
    quantity,
    thickness,
    solderMask,
    surfaceFinish: FINISHES.find((f) => f.id === surfaceFinish)?.label || surfaceFinish,
    speed,
    estimatedPkrMin: minEst,
    estimatedPkrMax: maxEst,
    unitPkr: unitEst,
  };

  const handleApply = () => {
    if (onApplySpecs) {
      onApplySpecs(currentSpecs);
    }
  };

  const waText = encodeURIComponent(
    `Hi SmartZone! I calculated a PCB estimate on smartzone.pk:\n` +
      `• Dimensions: ${length}x${width}mm\n` +
      `• Layers: ${layers} Layer(s)\n` +
      `• Quantity: ${quantity} pcs\n` +
      `• Mask: ${solderMask}, Finish: ${currentSpecs.surfaceFinish}\n` +
      `• Est. Cost: Rs. ${minEst.toLocaleString()} - Rs. ${maxEst.toLocaleString()}\n\n` +
      `I want to send my Gerber files for confirmation.`,
  );
  const waUrl = `https://wa.me/${whatsappPhone.replace(/[^0-9]/g, "")}?text=${waText}`;

  return (
    <div id="pcb-calculator" className="scroll-mt-24 mb-10 sm:mb-14">
      <div className="rounded-[32px_16px] border border-[#CBD5E1] bg-white p-5 shadow-[0_20px_40px_-15px_rgba(11,25,44,0.08)] sm:rounded-[40px_20px] sm:p-8 lg:p-10">
        <div className="mb-8 flex flex-col justify-between gap-4 border-b border-slate-100 pb-6 md:flex-row md:items-end">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#0052B4]/20 bg-[#0052B4]/10 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#0052B4]">
              <Cpu className="h-3.5 w-3.5" /> Instant Estimate Tool
            </div>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#0B192C] sm:text-3xl">
              PCB Prototyping Cost Calculator
            </h2>
            <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-slate-500">
              Select your specifications for an instant ballpark cost estimate in PKR before uploading your Gerbers.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowGerberHelp(!showGerberHelp)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0052B4] hover:underline"
          >
            <HelpCircle className="h-4 w-4" />
            {showGerberHelp ? "Hide Gerber Checklist" : "Gerber File Checklist & Guide"}
          </button>
        </div>

        {/* Gerber File Export Checklist Drawer */}
        {showGerberHelp && (
          <div className="mb-8 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-5 text-sm">
            <div className="flex items-center gap-2 font-bold text-[#0B192C]">
              <FileArchive className="h-5 w-5 text-[#0052B4]" />
              Gerber &amp; NC Drill Package Guidelines (ZIP / RAR)
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Make sure your compressed archive includes these layers from KiCad, Altium, Eagle, or EasyEDA:
            </p>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-lg bg-white p-2.5 border border-indigo-100/80">
                <span className="font-semibold text-slate-800">1. Copper Layers</span>
                <p className="text-[11px] text-slate-500">.GTL (Top Copper), .GBL (Bottom Copper), .G1/.G2 (Inner)</p>
              </div>
              <div className="rounded-lg bg-white p-2.5 border border-indigo-100/80">
                <span className="font-semibold text-slate-800">2. Solder Mask</span>
                <p className="text-[11px] text-slate-500">.GTS (Top Mask), .GBS (Bottom Mask)</p>
              </div>
              <div className="rounded-lg bg-white p-2.5 border border-indigo-100/80">
                <span className="font-semibold text-slate-800">3. Silkscreen Legend</span>
                <p className="text-[11px] text-slate-500">.GTO (Top Legend), .GBO (Bottom Legend)</p>
              </div>
              <div className="rounded-lg bg-white p-2.5 border border-indigo-100/80">
                <span className="font-semibold text-slate-800">4. NC Drill File</span>
                <p className="text-[11px] text-slate-500">.DRL / .TXT Excellon formatted hole &amp; via drill data</p>
              </div>
              <div className="rounded-lg bg-white p-2.5 border border-indigo-100/80">
                <span className="font-semibold text-slate-800">5. Board Outline</span>
                <p className="text-[11px] text-slate-500">.GKO / .GML or Edge.Cuts defining exact dimensions</p>
              </div>
              <div className="rounded-lg bg-white p-2.5 border border-indigo-100/80">
                <span className="font-semibold text-slate-800">6. Assembly / BOM (Optional)</span>
                <p className="text-[11px] text-slate-500">BOM.xlsx + Pick &amp; Place CPL if you need SMT assembly</p>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Controls Column */}
          <div className="space-y-6 lg:col-span-7">
            {/* 1. Layers */}
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                1. Layer Count
              </label>
              <div className="mt-2 grid grid-cols-3 gap-2 sm:gap-3">
                {LAYERS.map((l) => (
                  <button
                    key={l.val}
                    type="button"
                    onClick={() => setLayers(l.val)}
                    className={cn(
                      "flex flex-col items-center justify-center rounded-xl border p-3 text-center transition",
                      layers === l.val
                        ? "border-[#0052B4] bg-[#0052B4]/5 text-[#0052B4] ring-2 ring-[#0052B4]/20"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300",
                    )}
                  >
                    <span className="text-sm font-bold">{l.label}</span>
                    <span className="mt-0.5 text-[10px] text-slate-500 leading-tight">{l.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* 2. Dimensions */}
            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  2. Board Dimensions (mm)
                </label>
                <span className="text-xs text-slate-400">
                  Area: <strong className="text-slate-700">{areaCm2.toFixed(1)} cm²</strong>
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {PRESET_SIZES.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setLength(p.l);
                      setWidth(p.w);
                    }}
                    className={cn(
                      "rounded-lg border px-2.5 py-1 text-xs font-medium transition",
                      length === p.l && width === p.w
                        ? "border-[#0052B4] bg-[#0052B4] text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100",
                    )}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div>
                  <span className="text-[11px] font-semibold text-slate-500">Length (mm)</span>
                  <Input
                    type="number"
                    min={10}
                    max={500}
                    value={length}
                    onChange={(e) => setLength(Math.max(10, Number(e.target.value) || 10))}
                    className="mt-1 h-11 rounded-xl"
                  />
                </div>
                <div>
                  <span className="text-[11px] font-semibold text-slate-500">Width (mm)</span>
                  <Input
                    type="number"
                    min={10}
                    max={500}
                    value={width}
                    onChange={(e) => setWidth(Math.max(10, Number(e.target.value) || 10))}
                    className="mt-1 h-11 rounded-xl"
                  />
                </div>
              </div>
            </div>

            {/* 3. Quantity */}
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                3. Quantity (Boards)
              </label>
              <div className="mt-2 grid grid-cols-5 gap-2">
                {QUANTITIES.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setQuantity(q)}
                    className={cn(
                      "h-11 rounded-xl border text-sm font-bold transition",
                      quantity === q
                        ? "border-[#FF7A00] bg-[#FF7A00] text-white shadow-sm"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300",
                    )}
                  >
                    {q} pcs
                  </button>
                ))}
              </div>
            </div>

            {/* 4. Solder Mask & Surface Finish */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  4. Solder Mask Color
                </label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {COLORS.map((c) => (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => setSolderMask(c.name)}
                      className={cn(
                        "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition",
                        solderMask === c.name
                          ? "border-[#0052B4] bg-[#0052B4]/10 text-[#0052B4] font-bold"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
                      )}
                    >
                      <span
                        className="h-3 w-3 rounded-full border border-slate-300 shadow-xs"
                        style={{ backgroundColor: c.bg }}
                      />
                      {c.name}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  5. Surface Finish
                </label>
                <div className="mt-2 space-y-1.5">
                  {FINISHES.map((f) => (
                    <label
                      key={f.id}
                      className={cn(
                        "flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-xs transition",
                        surfaceFinish === f.id
                          ? "border-[#0052B4] bg-[#0052B4]/5 text-[#0052B4]"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="surfaceFinish"
                          checked={surfaceFinish === f.id}
                          onChange={() => setSurfaceFinish(f.id)}
                          className="h-3.5 w-3.5 text-[#0052B4]"
                        />
                        <span className="font-semibold">{f.label}</span>
                      </div>
                      <span className="text-[10px] text-slate-400">{f.desc}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            {/* 6. Turnaround Speed */}
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                6. Turnaround Priority
              </label>
              <div className="mt-2 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setSpeed("standard")}
                  className={cn(
                    "flex flex-col items-start rounded-xl border p-3 text-left transition",
                    speed === "standard"
                      ? "border-emerald-600 bg-emerald-50/50 text-emerald-950 ring-2 ring-emerald-600/20"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
                  )}
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                    <Clock className="h-3.5 w-3.5" /> Standard Turnaround
                  </div>
                  <span className="mt-1 text-sm font-semibold">5 – 7 Business Days</span>
                  <span className="text-[11px] text-slate-500">Most economical for prototypes</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSpeed("express")}
                  className={cn(
                    "flex flex-col items-start rounded-xl border p-3 text-left transition",
                    speed === "express"
                      ? "border-[#FF7A00] bg-amber-50/50 text-amber-950 ring-2 ring-[#FF7A00]/20"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
                  )}
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#FF7A00]">
                    <Zap className="h-3.5 w-3.5" /> Rapid Express
                  </div>
                  <span className="mt-1 text-sm font-semibold">3 – 4 Business Days</span>
                  <span className="text-[11px] text-slate-500">Rush job for tight project deadlines</span>
                </button>
              </div>
            </div>
          </div>

          {/* Real-time Estimate Card Column */}
          <div className="lg:col-span-5">
            <div className="sticky top-24 rounded-2xl border-2 border-[#0052B4]/25 bg-gradient-to-b from-[#F8FAFC] to-[#EFF6FF] p-6 shadow-md">
              <div className="flex items-center justify-between border-b border-blue-100 pb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-[#0052B4]">
                  Estimated Price (PKR)
                </span>
                <Badge className="bg-emerald-600 text-white font-medium text-[11px]">
                  DFM Check Included
                </Badge>
              </div>

              <div className="my-5">
                <div className="text-3xl font-extrabold text-[#0B192C] tracking-tight">
                  Rs. {minEst.toLocaleString()} – {maxEst.toLocaleString()}
                </div>
                <div className="mt-1 flex items-center gap-2 text-xs text-slate-600">
                  <span>Approx. <strong>Rs. {unitEst.toLocaleString()} / board</strong></span>
                  <span>•</span>
                  <span>{quantity} boards</span>
                </div>
              </div>

              {/* Specs Breakdown Summary */}
              <div className="space-y-2 rounded-xl bg-white p-3.5 text-xs border border-blue-100">
                <div className="flex justify-between text-slate-600">
                  <span>Board Size:</span>
                  <span className="font-semibold text-slate-800">{length} × {width} mm</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Layers:</span>
                  <span className="font-semibold text-slate-800">{layers} Layer(s) (FR4)</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Color / Finish:</span>
                  <span className="font-semibold text-slate-800">{solderMask} / {currentSpecs.surfaceFinish}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Lead Time:</span>
                  <span className="font-semibold text-emerald-700">
                    {speed === "express" ? "3–4 Business Days (Rush)" : "5–7 Business Days"}
                  </span>
                </div>
              </div>

              <div className="mt-5 space-y-2.5">
                <Button
                  onClick={handleApply}
                  className="w-full min-h-[46px] rounded-xl bg-[#FF7A00] text-sm font-bold text-white shadow hover:bg-[#E56E00]"
                >
                  Apply Specs to Quote Form <ArrowRight className="ml-2 h-4 w-4" />
                </Button>

                <Button
                  variant="outline"
                  asChild
                  className="w-full min-h-[44px] rounded-xl border-emerald-600/30 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                >
                  <a href={waUrl} target="_blank" rel="noopener noreferrer">
                    <MessageCircle className="mr-2 h-4 w-4 text-emerald-600" />
                    Verify Quote on WhatsApp
                  </a>
                </Button>
              </div>

              {/* Trust Badges */}
              <div className="mt-6 pt-4 border-t border-blue-100/80 space-y-2 text-[11px] text-slate-500">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  <span>100% E-Tested (Zero Open / Shorts Guarantee)</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  <span>Free Pre-Production DFM Review by Engineers</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  <span>Tracked Courier Delivery across Pakistan</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
