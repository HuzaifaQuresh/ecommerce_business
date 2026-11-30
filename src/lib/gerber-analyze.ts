/** Client-side Gerber ZIP analysis (layers, board size, JLC-style SVG preview). */

export type GerberLayerPreview = {
  id: string;
  fileName: string;
  type: string;
  side: string | null;
  label: string;
  svg: string;
};

export type GerberAnalysis = {
  layerCount: number;
  lengthMm: number;
  widthMm: number;
  lengthIn: number;
  widthIn: number;
  boardAreaMm2: number;
  topSvg: string | null;
  bottomSvg: string | null;
  summary: string;
  fileName: string;
  detectedLayers: string[];
  /** Per-layer SVG for interactive viewer (toggle layers). */
  layerPreviews: GerberLayerPreview[];
  drillHoleCount: number;
  drillToolCount: number;
  boardShape: "rectangular" | "irregular" | "unknown";
  /** Customer-facing validation messages (missing outline, drills, etc.). */
  warnings: string[];
  outlineConfidence: "high" | "low" | "missing";
};

const MM_PER_IN = 25.4;

/** pcb-stackup defaults — green soldermask + gold ENIG (JLC-style). */
const STACKUP_COLORS = {
  fr4: "#2d5c3a",
  cu: "#cccccc",
  cf: "#cc9933",
  sm: "#1a5c2ee6",
  ss: "#ffffff",
  sp: "#c4a035",
  out: "#0a0a0a",
};

type LayerMeta = { type: string | null; side: string | null };

import { loadGerberZipEntries, loadGerberZipEntriesFromBuffer } from "@/lib/zip-archive";
import { svgHasDrawableContent } from "@/lib/gerber-svg-display";

type ZipEntry = { name: string; base: string; content: string };

type StackupLayer = {
  filename: string;
  side: string | null;
  type: string | null;
  converter: unknown;
};

function interopDefault<T>(mod: T & { default?: T }): T {
  const m = mod as { default?: T };
  return (m.default ?? mod) as T;
}

/** gerber-to-svg / readable-stream expect Node globals in the browser. */
async function ensureGerberBrowserPolyfills() {
  const g = globalThis as typeof globalThis & {
    process?: { env?: Record<string, string | undefined>; nextTick?: (...args: unknown[]) => void };
    Buffer?: { from?: (...args: unknown[]) => unknown };
  };
  if (typeof g.Buffer?.from === "function") {
    if (!g.process) g.process = { env: {} };
    return;
  }
  if (!g.process) g.process = { env: {} };
  if (typeof g.process.nextTick !== "function") {
    g.process.nextTick = (fn: unknown, ...args: unknown[]) => {
      queueMicrotask(() => {
        if (typeof fn === "function") (fn as (...a: unknown[]) => void)(...args);
      });
    };
  }
  if (g.process.env == null) g.process.env = {};

  if (typeof g.Buffer?.from !== "function") {
    try {
      const mod = await import("buffer");
      const Buf =
        (mod as { Buffer?: typeof g.Buffer }).Buffer ??
        (mod as { default?: { Buffer?: typeof g.Buffer } }).default?.Buffer;
      if (Buf) g.Buffer = Buf;
    } catch {
      // preview may still fail without Buffer; size detection does not need it
    }
  }
}

function roundMm(n: number): number {
  if (!Number.isFinite(n) || n <= 0) return 0;
  const rounded = Math.round(n * 10) / 10;
  if (rounded >= 50) return Math.round(rounded);
  return Math.max(5, Math.min(1200, rounded));
}

function snapLayerCount(copperLayers: number): number {
  if (copperLayers <= 1) return 1;
  if (copperLayers <= 2) return 2;
  if (copperLayers <= 4) return 4;
  if (copperLayers <= 6) return 6;
  return 8;
}

/** Gerber plotter bounds → mm; widthMm = shorter side, lengthMm = longer side (JLC-style). */
function toMm(width: number, height: number, units?: string) {
  let w = width;
  let h = height;
  const u = (units || "mm").toLowerCase();
  if (u !== "mm") {
    w *= MM_PER_IN;
    h *= MM_PER_IN;
  }
  const shortMm = roundMm(Math.min(w, h));
  const longMm = roundMm(Math.max(w, h));
  if (!shortMm || !longMm) return null;
  return {
    widthMm: shortMm,
    lengthMm: longMm,
    widthIn: Math.round((shortMm / MM_PER_IN) * 100) / 100,
    lengthIn: Math.round((longMm / MM_PER_IN) * 100) / 100,
  };
}

const OUTLINE_FILE_RE =
  /(?:edge[-_.\s]*cuts?|outline|board[-_.\s]*outline|profile|contour|\.gko\b|\.gm1\b|\.gml\b|\.rou\b|-rou\b)/i;

function isOutlineGerberFile(f: ZipEntry, typeByFilename: Record<string, LayerMeta>): boolean {
  const meta = typeByFilename[f.base] ?? typeByFilename[f.name];
  if (meta?.type === "outline") return true;
  if (meta?.type === "copper" || meta?.type === "soldermask" || meta?.type === "silkscreen")
    return false;
  const hay = `${f.name} ${f.base}`;
  return OUTLINE_FILE_RE.test(hay);
}

type SizeMm = NonNullable<ReturnType<typeof toMm>>;

function sizeLooksPlausible(size: SizeMm): boolean {
  const area = size.widthMm * size.lengthMm;
  return (
    size.widthMm >= 5 &&
    size.lengthMm >= 5 &&
    size.lengthMm <= 1200 &&
    area >= 25 &&
    area <= 900_000
  );
}

function sizesClose(a: SizeMm, b: SizeMm): boolean {
  const dw = Math.abs(a.widthMm - b.widthMm) / Math.max(a.widthMm, b.widthMm);
  const dl = Math.abs(a.lengthMm - b.lengthMm) / Math.max(a.lengthMm, b.lengthMm);
  return dw <= 0.12 && dl <= 0.12;
}

/** Prefer stackup plot bounds when outline text parse disagrees (KiCad offset coords). */
function resolveBoardSize(
  measured: SizeMm | null,
  stackup: { width: number; height: number; units: string } | null,
): SizeMm | null {
  const fromStack =
    stackup && stackup.width > 0 && stackup.height > 0
      ? toMm(stackup.width, stackup.height, stackup.units)
      : null;
  if (fromStack && measured) {
    return sizesClose(measured, fromStack) ? measured : fromStack;
  }
  return measured ?? fromStack;
}

/**
 * Measure board from Gerber coordinate text (more reliable than SVG width when
 * outline has no aperture / plotter returns 0×0). Auto-corrects FS digit format
 * when declared places produce absurd mm sizes (common EasyEDA X24 + 4.6 coords).
 */
function measureGerberTextExtents(content: string): SizeMm | null {
  if (!content?.trim()) return null;

  const fsMatch = content.match(/%FS[LT]?A?X(\d)(\d)Y(\d)(\d)\*%/i);
  const declaredPlaces: [number, number] = fsMatch
    ? [Number(fsMatch[1]), Number(fsMatch[2])]
    : [2, 4];
  const unitsIn = /%MOIN\*%/i.test(content);

  const coords: Array<{ x: number; y: number }> = [];
  const re = /X(-?\d+)(?:Y(-?\d+))?|Y(-?\d+)/gi;
  let m: RegExpExecArray | null;
  let lastX = 0;
  let lastY = 0;
  while ((m = re.exec(content)) !== null) {
    if (m[1] != null) lastX = Number(m[1]);
    if (m[2] != null) lastY = Number(m[2]);
    else if (m[3] != null) lastY = Number(m[3]);
    if (Number.isFinite(lastX) && Number.isFinite(lastY)) coords.push({ x: lastX, y: lastY });
  }
  if (coords.length < 2) return null;

  const placeCandidates: Array<[number, number]> = [
    declaredPlaces,
    [4, 6],
    [3, 5],
    [2, 5],
    [2, 4],
    [3, 6],
    [5, 5],
    [4, 5],
  ];
  // de-dupe
  const seen = new Set<string>();
  const uniquePlaces = placeCandidates.filter(([a, b]) => {
    const k = `${a}.${b}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  let best: { score: number; size: SizeMm } | null = null;

  for (const [intDigits, decDigits] of uniquePlaces) {
    const div = 10 ** decDigits;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const c of coords) {
      const x = c.x / div;
      const y = c.y / div;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    let w = maxX - minX;
    let h = maxY - minY;
    if (!(w > 0) || !(h > 0)) continue;

    // Prefer declared units; if size absurd in inches→mm, also try treating as mm raw
    const tryUnits: Array<"mm" | "in"> = unitsIn ? ["in", "mm"] : ["mm", "in"];
    for (const u of tryUnits) {
      const size = toMm(w, h, u);
      if (!size || !sizeLooksPlausible(size)) continue;
      // Prefer sizes in typical fab range 20–400mm long side; prefer matching declared places
      const long = size.lengthMm;
      const typical = long >= 20 && long <= 400 ? 40 : long >= 10 && long <= 600 ? 10 : 0;
      const declaredBonus =
        intDigits === declaredPlaces[0] && decDigits === declaredPlaces[1] ? 5 : 0;
      const areaScore = typical + declaredBonus;
      if (!best || areaScore > best.score) best = { score: areaScore, size };
    }
  }

  return best?.size ?? null;
}

/** Prefer board outline / Edge.Cuts — text extents first, then SVG plotter. */
async function measureBoardSizeMm(
  files: ZipEntry[],
  typeByFilename: Record<string, LayerMeta>,
): Promise<SizeMm | null> {
  const outlineFiles = files.filter((f) => isOutlineGerberFile(f, typeByFilename));
  const ordered = [
    ...outlineFiles.filter(
      (f) => (typeByFilename[f.base] ?? typeByFilename[f.name])?.type === "outline",
    ),
    ...outlineFiles.filter(
      (f) => (typeByFilename[f.base] ?? typeByFilename[f.name])?.type !== "outline",
    ),
  ];

  // 1) Direct coordinate parse (works even without apertures)
  for (const f of ordered) {
    const size = measureGerberTextExtents(f.content);
    if (size) return size;
  }

  // 2) SVG plotter outline
  let best: { area: number; size: SizeMm } | null = null;
  for (const f of ordered) {
    const rendered = await renderGerberSafely(f.content, `outline-${f.base}`, {
      plotAsOutline: OUTLINE_GAP_FILL_MM,
      color: "#ffffff",
    });
    if (!rendered || !(rendered.width > 0) || !(rendered.height > 0)) continue;
    const size = toMm(rendered.width, rendered.height, rendered.units);
    if (!size || !sizeLooksPlausible(size)) continue;
    const area = size.widthMm * size.lengthMm;
    if (!best || area > best.area) best = { area, size };
  }
  if (best) return best.size;

  // 3) Copper / any recognized layer text extents
  const copperFiles = files.filter((f) => {
    const t = (typeByFilename[f.base] ?? typeByFilename[f.name])?.type;
    return t === "copper" || t === "soldermask";
  });
  for (const f of [...copperFiles, ...files]) {
    if (ordered.includes(f)) continue;
    const size = measureGerberTextExtents(f.content);
    if (size) return size;
  }

  // 4) Copper SVG fallback
  const topFile = pickLayer(files, typeByFilename, (m) => m.type === "copper" && m.side === "top");
  if (topFile) {
    const rendered = await renderGerberSafely(topFile.content, `size-${topFile.base}`, {
      color: "#e8d44d",
    });
    if (rendered && rendered.width > 0 && rendered.height > 0) {
      const size = toMm(rendered.width, rendered.height, rendered.units);
      if (size && sizeLooksPlausible(size)) return size;
    }
  }

  return null;
}

function countCopperLayers(files: ZipEntry[], typeByFilename: Record<string, LayerMeta>) {
  let copper = 0;
  for (const f of files) {
    const meta = typeByFilename[f.base] ?? typeByFilename[f.name];
    if (meta?.type === "copper") copper += 1;
  }
  return copper;
}

function layerLabel(meta: LayerMeta, fileName: string): string {
  if (!meta?.type) return fileName;
  const side = meta.side ? ` (${meta.side})` : "";
  return `${meta.type}${side}: ${fileName}`;
}

/**
 * Max gap (mm) bridged when closing the board outline. KiCad / Altium arc corners leave
 * tiny gaps; at 0.011 mm the outline never closed, the board clip-path was empty and the
 * stackup preview rendered blank (only corner arcs visible). 0.05 mm closes them.
 */
const OUTLINE_GAP_FILL_MM = 0.05;

/** Dense copper pours easily exceed 1 MB of SVG; keep them instead of silently dropping. */
const MAX_LAYER_PREVIEW_CHARS = 4_000_000;

function layerPreviewColor(meta: LayerMeta): string {
  switch (meta.type) {
    case "copper":
      return STACKUP_COLORS.cf;
    case "silkscreen":
      return "#f8fafc";
    case "soldermask":
      return STACKUP_COLORS.sm;
    case "outline":
      return "#111111";
    case "drill":
      return "#ea580c";
    case "paste":
      return "#64748b";
    default:
      return "#cbd5e1";
  }
}

function humanLayerLabel(meta: LayerMeta): string {
  if (!meta?.type) return "Layer";
  const side = meta.side && meta.side !== "all" && meta.side !== "inner" ? ` ${meta.side}` : "";
  const inner = meta.side === "inner" ? " inner" : "";
  const names: Record<string, string> = {
    copper: "Copper",
    soldermask: "Soldermask",
    silkscreen: "Silkscreen",
    outline: "Board outline",
    drill: "Drill",
    paste: "Paste",
  };
  return `${names[meta.type] ?? meta.type}${inner}${side}`.trim();
}

function summarizeDrillFiles(files: ZipEntry[], typeByFilename: Record<string, LayerMeta>) {
  let holeCount = 0;
  const tools = new Set<string>();
  for (const f of files) {
    const meta = typeByFilename[f.base] ?? typeByFilename[f.name];
    const isDrill =
      meta?.type === "drill" || /\.(drl|txt|xln)$/i.test(f.base) || /drill/i.test(f.name);
    if (!isDrill) continue;
    const toolRe = /T(\d+)/gi;
    let m: RegExpExecArray | null;
    while ((m = toolRe.exec(f.content)) !== null) tools.add(m[1]);
    const hits = f.content.match(/D0?3\b/gi);
    if (hits) holeCount += hits.length;
    else {
      const coordHits = f.content.match(/X-?\d+Y-?\d+/gi);
      if (coordHits) holeCount += coordHits.length;
    }
  }
  return { drillHoleCount: holeCount, drillToolCount: tools.size };
}

async function buildLayerPreviews(
  files: ZipEntry[],
  typeByFilename: Record<string, LayerMeta>,
): Promise<GerberLayerPreview[]> {
  const previews: GerberLayerPreview[] = [];
  const ordered = [...files].sort((a, b) => a.base.localeCompare(b.base));

  for (const f of ordered) {
    const meta = typeByFilename[f.base] ?? typeByFilename[f.name];
    if (!meta?.type) continue;
    const allowed = new Set(["copper", "soldermask", "silkscreen", "outline", "drill", "paste"]);
    if (!allowed.has(meta.type)) continue;

    const rendered = await renderGerberSafely(f.content, `layer-${f.base}`, {
      plotAsOutline: meta.type === "outline" ? OUTLINE_GAP_FILL_MM : undefined,
      color: layerPreviewColor(meta),
    });
    if (!rendered?.svg || !svgHasDrawableContent(rendered.svg)) continue;
    if (rendered.svg.length > MAX_LAYER_PREVIEW_CHARS) continue;

    previews.push({
      id: safeSvgId(f.base),
      fileName: f.base,
      type: meta.type,
      side: meta.side,
      label: humanLayerLabel(meta),
      svg: rendered.svg,
    });
    if (previews.length >= 24) break;
  }
  return previews;
}

function inferBoardShape(outlineSvg: string | null): GerberAnalysis["boardShape"] {
  if (!outlineSvg) return "unknown";
  if (/A\s*\d|ellipse|circle/i.test(outlineSvg)) return "irregular";
  return "rectangular";
}

function safeSvgId(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 48);
}

async function unzipGerberEntries(file: File): Promise<ZipEntry[]> {
  return loadGerberZipEntries(file);
}

function renderLayerConverter(entry: ZipEntry, meta: LayerMeta): Promise<StackupLayer | null> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (layer: StackupLayer | null) => {
      if (settled) return;
      settled = true;
      resolve(layer);
    };

    ensureGerberBrowserPolyfills()
      .then(() => import("gerber-to-svg"))
      .then((mod) => {
        const gerberToSvg = interopDefault(mod) as (
          input: string,
          opts?: Record<string, unknown>,
          cb?: (err: unknown) => void,
        ) => { on: (ev: string, fn: () => void) => void };

        const opts: Record<string, unknown> = {
          id: safeSvgId(entry.base),
        };
        if (meta.type === "outline") {
          // gerber-to-svg reads plotAsOutline at the top level (a nested `plotter` key is ignored).
          opts.plotAsOutline = OUTLINE_GAP_FILL_MM;
        }

        try {
          const converter = gerberToSvg(entry.content, opts, (err) => {
            if (err) return finish(null);
            if (!meta.type) return finish(null);
            finish({
              filename: entry.base,
              side: meta.side,
              type: meta.type,
              converter,
            });
          });
          converter.on?.("error", () => finish(null));
        } catch {
          finish(null);
        }
      })
      .catch(() => finish(null));
  });
}

type RenderedLayer = { svg: string; width: number; height: number; units: string };

function renderGerberSafely(
  content: string,
  id: string,
  options?: { plotAsOutline?: boolean | number; color?: string },
): Promise<RenderedLayer | null> {
  return new Promise((resolve) => {
    let settled = false;
    const done = (result: RenderedLayer | null) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    // Large fab ZIPs can take a few seconds in-browser
    const timer = setTimeout(() => done(null), 60000);

    ensureGerberBrowserPolyfills()
      .then(() => import("gerber-to-svg"))
      .then((mod) => {
        const gerberToSvg = interopDefault(mod) as (
          input: string,
          opts?: Record<string, unknown>,
          cb?: (err: unknown, svg?: string) => void,
        ) => {
          on: (ev: string, fn: () => void) => void;
          width?: number;
          height?: number;
          units?: string;
        };

        try {
          const converter = gerberToSvg(
            content,
            {
              id: safeSvgId(id),
              attributes: { color: options?.color ?? "#f0c040" },
              ...(options?.plotAsOutline ? { plotAsOutline: options.plotAsOutline } : {}),
            },
            (err, svg) => {
              clearTimeout(timer);
              if (err || !svg) return done(null);
              done({
                svg,
                width: converter.width ?? 0,
                height: converter.height ?? 0,
                units: converter.units || "mm",
              });
            },
          );
          converter.on?.("error", () => {
            clearTimeout(timer);
            done(null);
          });
        } catch {
          clearTimeout(timer);
          done(null);
        }
      })
      .catch(() => {
        clearTimeout(timer);
        done(null);
      });
  });
}

function pickLayer(
  files: ZipEntry[],
  typeByFilename: Record<string, LayerMeta>,
  predicate: (meta: LayerMeta) => boolean,
): ZipEntry | undefined {
  return files.find((f) => {
    const meta = typeByFilename[f.base] ?? typeByFilename[f.name];
    return meta && predicate(meta);
  });
}

async function buildStackupPreview(
  files: ZipEntry[],
  typeByFilename: Record<string, LayerMeta>,
  stackId: string,
) {
  const candidates = files.filter((f) => {
    const meta = typeByFilename[f.base] ?? typeByFilename[f.name];
    return meta?.type;
  });

  const converted = await Promise.all(
    candidates.map(async (f) => {
      const meta = typeByFilename[f.base] ?? typeByFilename[f.name];
      return renderLayerConverter(f, meta);
    }),
  );

  const stackupLayers = converted.filter((l): l is StackupLayer => l != null);
  if (stackupLayers.length < 1) return null;

  try {
    const createStackup = interopDefault(await import("pcb-stackup-core")) as (
      layers: StackupLayer[],
      opts?: Record<string, unknown>,
    ) => {
      top: { svg: unknown; width: number; height: number; units: string };
      bottom: { svg: unknown; width: number; height: number; units: string };
    };

    const stackup = createStackup(stackupLayers, {
      id: stackId,
      color: STACKUP_COLORS,
      outlineGapFill: OUTLINE_GAP_FILL_MM,
    });

    const topSvg = stackup.top?.svg != null ? String(stackup.top.svg) : null;
    const bottomSvg = stackup.bottom?.svg != null ? String(stackup.bottom.svg) : null;
    if (!topSvg && !bottomSvg) return null;

    return {
      topSvg,
      bottomSvg,
      width: stackup.top?.width ?? 0,
      height: stackup.top?.height ?? 0,
      units: stackup.top?.units ?? "mm",
    };
  } catch (err) {
    console.warn("stackup preview failed:", err);
    return null;
  }
}

/**
 * Core Gerber analyze (browser or Workers API).
 */
export async function analyzeGerberArchive(
  buffer: ArrayBuffer,
  fileName: string,
): Promise<GerberAnalysis> {
  await ensureGerberBrowserPolyfills();
  const files = await loadGerberZipEntriesFromBuffer(buffer);

  const whatsThatGerber = interopDefault(await import("whats-that-gerber")) as (
    names: string[],
  ) => Record<string, LayerMeta>;

  const typeByFilename: Record<string, LayerMeta> = {};
  for (const f of files) {
    const fromBase = whatsThatGerber([f.base])[f.base];
    const fromPath = whatsThatGerber([f.name])[f.name];
    const meta = fromBase?.type ? fromBase : fromPath;
    typeByFilename[f.base] = meta ?? { type: null, side: null };
    typeByFilename[f.name] = meta ?? { type: null, side: null };
  }

  const recognized = files.filter(
    (f) => typeByFilename[f.base]?.type || typeByFilename[f.name]?.type,
  );
  if (!recognized.length) {
    throw new Error(
      "No recognizable Gerber layers in this ZIP. Use a standard fab export (.GTL, .GBL, .GKO, etc.).",
    );
  }

  const copperLayers = countCopperLayers(files, typeByFilename);
  const layerCount = snapLayerCount(copperLayers || 2);

  const detectedLayers = recognized.map((f) => {
    const meta = typeByFilename[f.base] ?? typeByFilename[f.name];
    return layerLabel(meta, f.base);
  });

  let lengthMm = 100;
  let widthMm = 100;
  let lengthIn = 3.94;
  let widthIn = 3.94;
  let topSvg: string | null = null;
  let bottomSvg: string | null = null;

  const drillStats = summarizeDrillFiles(files, typeByFilename);

  const [stackup, measured, layerPreviews] = await Promise.all([
    buildStackupPreview(files, typeByFilename, safeSvgId(fileName)),
    measureBoardSizeMm(files, typeByFilename),
    buildLayerPreviews(files, typeByFilename),
  ]);

  const resolved = resolveBoardSize(
    measured,
    stackup ? { width: stackup.width, height: stackup.height, units: stackup.units } : null,
  );
  if (resolved) {
    lengthMm = resolved.lengthMm;
    widthMm = resolved.widthMm;
    lengthIn = resolved.lengthIn;
    widthIn = resolved.widthIn;
  }

  if (stackup) {
    if (svgHasDrawableContent(stackup.topSvg)) topSvg = stackup.topSvg;
    if (svgHasDrawableContent(stackup.bottomSvg)) bottomSvg = stackup.bottomSvg;
  }

  if (!topSvg) {
    const anyCopper =
      pickLayer(files, typeByFilename, (m) => m.type === "copper" && m.side === "top") ??
      pickLayer(files, typeByFilename, (m) => m.type === "copper");
    const rendered = anyCopper
      ? await renderGerberSafely(anyCopper.content, `top-${anyCopper.base}`, {
          color: STACKUP_COLORS.cu,
        })
      : null;
    if (rendered?.svg && svgHasDrawableContent(rendered.svg)) topSvg = rendered.svg;
  }

  const boardAreaMm2 = Math.round(lengthMm * widthMm * 100) / 100;
  const outlineSvg = layerPreviews.find((l) => l.type === "outline")?.svg ?? null;
  const summary = `Detected ${layerCount} layer board of ${widthMm}×${lengthMm}mm (${widthIn}×${lengthIn} inches) · ${fileName}.`;

  const hasOutlineLayer = layerPreviews.some((l) => l.type === "outline");
  const warnings: string[] = [];
  let outlineConfidence: GerberAnalysis["outlineConfidence"] = "missing";

  if (measured) {
    outlineConfidence = "high";
  } else if (resolved) {
    outlineConfidence = "low";
    warnings.push("Board size inferred without a clear outline — please confirm width and length.");
  } else {
    warnings.push("Could not detect board size from geometry — enter dimensions manually.");
  }

  if (!hasOutlineLayer) {
    warnings.push("No board outline layer found (.GKO, Edge.Cuts, GM1).");
  }
  if (!svgHasDrawableContent(topSvg) && !layerPreviews.some((l) => svgHasDrawableContent(l.svg))) {
    warnings.push("Preview could not be rendered — try re-exporting Gerber from your CAD tool.");
  }
  if (drillStats.drillToolCount === 0 && !files.some((f) => /\.(drl|txt|xln)$/i.test(f.base))) {
    warnings.push("No Excellon drill file detected (.DRL / .TXT).");
  }
  if (layerCount !== copperLayers && copperLayers > 0) {
    warnings.push(
      `Detected ${copperLayers} copper file(s); confirm layer count (${layerCount}) before ordering.`,
    );
  }

  return {
    layerCount,
    lengthMm,
    widthMm,
    lengthIn,
    widthIn,
    boardAreaMm2,
    topSvg,
    bottomSvg,
    summary,
    fileName,
    detectedLayers,
    layerPreviews,
    drillHoleCount: drillStats.drillHoleCount,
    drillToolCount: drillStats.drillToolCount,
    boardShape: inferBoardShape(outlineSvg),
    warnings,
    outlineConfidence,
  };
}

/** Parse a Gerber .zip in the browser; does not upload. */
export async function analyzeGerberZip(file: File): Promise<GerberAnalysis> {
  return analyzeGerberArchive(await file.arrayBuffer(), file.name);
}
