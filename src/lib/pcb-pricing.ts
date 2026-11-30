/**
 * Configurable PCB fab / PCBA pricing (admin rates can replace defaults later).
 */

export type PcbPricingRates = {
  baseTooling: Record<1 | 2 | 4 | 6 | 8, number>;
  ratePerSqM: Record<1 | 2 | 4 | 6 | 8, number>;
  minOrderPkr: number;
  enigPerSqM: number;
  haslLeadPkr: number;
  leadFreeHaslPkr: number;
  copper2ozMultiplier: number;
  copper25ozMultiplier: number;
  castellatedPkr: number;
  thicknessAdderPkr: Record<string, number>;
  solderMaskAdderPkr: Record<string, number>;
  tg150Multiplier: number;
  aluminumBasePkr: number;
  goldFingersPkr: number;
  flyingProbePkr: number;
  shippingStandardPkr: number;
  shippingExpressPkr: number;
  pcbaEconomicSetup: number;
  pcbaStandardSetup: number;
  pcbaPerBoardEstimate: number;
  stencilFrameworkPkr: number;
  stencilLaserPkr: number;
  usdToPkr: number;
  componentProcurementMargin: number;
};

export const DEFAULT_PCB_PRICING: PcbPricingRates = {
  baseTooling: { 1: 1400, 2: 1900, 4: 4600, 6: 9800, 8: 12800 },
  ratePerSqM: { 1: 9000, 2: 12500, 4: 26000, 6: 48000, 8: 62000 },
  minOrderPkr: 2400,
  enigPerSqM: 4000,
  haslLeadPkr: 0,
  leadFreeHaslPkr: 450,
  copper2ozMultiplier: 1.25,
  copper25ozMultiplier: 1.5,
  castellatedPkr: 1200,
  thicknessAdderPkr: {
    "0.4mm": 800,
    "0.6mm": 500,
    "0.8mm": 350,
    "1.0mm": 200,
    "1.2mm": 100,
    "1.6mm": 0,
    "2.0mm": 450,
  },
  solderMaskAdderPkr: {
    Green: 0,
    Blue: 200,
    Red: 200,
    Black: 250,
    White: 400,
    Yellow: 300,
    Purple: 300,
  },
  tg150Multiplier: 1.08,
  aluminumBasePkr: 3500,
  goldFingersPkr: 1800,
  flyingProbePkr: 600,
  shippingStandardPkr: 0,
  shippingExpressPkr: 1200,
  pcbaEconomicSetup: 3500,
  pcbaStandardSetup: 5500,
  pcbaPerBoardEstimate: 400,
  stencilFrameworkPkr: 4800,
  stencilLaserPkr: 2200,
  usdToPkr: 278,
  componentProcurementMargin: 0.12,
};

function snapLayers(layers: number): 1 | 2 | 4 | 6 | 8 {
  if (layers <= 1) return 1;
  if (layers <= 2) return 2;
  if (layers <= 4) return 4;
  if (layers <= 6) return 6;
  return 8;
}

export type PcbQuoteInput = {
  lengthMm: number;
  widthMm: number;
  quantity: number;
  layers: number;
  thickness: string;
  solderMask: string;
  baseMaterial: string;
  materialType: string;
  surfaceFinish: string;
  copperWeight: string;
  castellatedHoles: string;
  goldFingers: string;
  electricalTest: string;
  expressDelivery: boolean;
  assemblyEnabled: boolean;
  assemblySide: string;
  pcbaType: string;
  pcbaQty: number;
  stencilEnabled: boolean;
  stencilType: string;
  stencilSide: string;
  stencilQty: number;
};

export function calculatePcbQuote(input: PcbQuoteInput, rates: PcbPricingRates = DEFAULT_PCB_PRICING) {
  const areaSqM = ((input.lengthMm || 100) * (input.widthMm || 100)) / 1_000_000;
  const totalArea = areaSqM * input.quantity;
  const layerKey = snapLayers(input.layers);

  let pcbFab = rates.baseTooling[layerKey] + totalArea * rates.ratePerSqM[layerKey];

  pcbFab += rates.thicknessAdderPkr[input.thickness] ?? 0;
  pcbFab += rates.solderMaskAdderPkr[input.solderMask] ?? 0;

  if (input.baseMaterial === "Aluminum") pcbFab += rates.aluminumBasePkr;
  if (input.materialType.includes("TG150") || input.materialType.includes("TG170")) {
    pcbFab *= rates.tg150Multiplier;
  }

  if (input.surfaceFinish.includes("HASL") && !input.surfaceFinish.includes("LeadFree")) {
    pcbFab += rates.haslLeadPkr;
  }
  if (input.surfaceFinish.includes("LeadFree")) pcbFab += rates.leadFreeHaslPkr;
  if (input.surfaceFinish.includes("ENIG")) pcbFab += Math.max(1200, totalArea * rates.enigPerSqM);

  if (input.copperWeight === "2 oz") pcbFab *= rates.copper2ozMultiplier;
  if (input.copperWeight === "2.5 oz" || input.copperWeight === "3.5 oz") {
    pcbFab *= rates.copper25ozMultiplier;
  }
  if (input.castellatedHoles === "Yes") pcbFab += rates.castellatedPkr;
  if (input.goldFingers === "Yes") pcbFab += rates.goldFingersPkr;
  if (input.electricalTest.includes("Flying Probe")) pcbFab += rates.flyingProbePkr;

  const pcbCostPkr = Math.round(Math.max(rates.minOrderPkr, pcbFab));

  let assemblyCost = 0;
  if (input.assemblyEnabled) {
    const setup = input.pcbaType === "Economic" ? rates.pcbaEconomicSetup : rates.pcbaStandardSetup;
    const sideMultiplier = input.assemblySide === "Both sides" ? 1.7 : 1;
    assemblyCost = Math.round(setup * sideMultiplier + input.pcbaQty * rates.pcbaPerBoardEstimate);
  }

  let stencilCost = 0;
  if (input.stencilEnabled) {
    stencilCost = input.stencilType === "Framework" ? rates.stencilFrameworkPkr : rates.stencilLaserPkr;
    if (input.stencilSide.includes("Both") || input.stencilSide.includes("Top & Bottom")) stencilCost *= 1.6;
    stencilCost *= input.stencilQty || 1;
  }

  const shippingPkr = input.expressDelivery ? rates.shippingExpressPkr : rates.shippingStandardPkr;

  const weightKg = Math.max(0.15, Math.round(totalArea * 3.8 * 10) / 10);

  return {
    pcbCostPkr,
    assemblyCostPkr: assemblyCost,
    stencilCostPkr: Math.round(stencilCost),
    shippingPkr,
    totalPkr: pcbCostPkr + assemblyCost + Math.round(stencilCost) + shippingPkr,
    weightKg,
    areaSqM: totalArea,
  };
}

/** Deep-merge admin JSON over defaults (nested tooling / adder maps). */
export function mergePcbPricingRates(partial: Partial<PcbPricingRates> | null | undefined): PcbPricingRates {
  if (!partial) return DEFAULT_PCB_PRICING;
  return {
    ...DEFAULT_PCB_PRICING,
    ...partial,
    baseTooling: { ...DEFAULT_PCB_PRICING.baseTooling, ...partial.baseTooling },
    ratePerSqM: { ...DEFAULT_PCB_PRICING.ratePerSqM, ...partial.ratePerSqM },
    thicknessAdderPkr: { ...DEFAULT_PCB_PRICING.thicknessAdderPkr, ...partial.thicknessAdderPkr },
    solderMaskAdderPkr: { ...DEFAULT_PCB_PRICING.solderMaskAdderPkr, ...partial.solderMaskAdderPkr },
  };
}