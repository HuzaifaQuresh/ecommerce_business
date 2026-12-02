/** Detect and load Gerber archives (.zip only). */

const ZIP_MIME = new Set([
  "application/zip",
  "application/x-zip",
  "application/x-zip-compressed",
  "multipart/x-zip",
]);

export async function isZipArchive(file: File): Promise<boolean> {
  if (/\.zip$/i.test(file.name)) return true;
  if (file.type && ZIP_MIME.has(file.type)) return true;
  if (file.size < 4) return false;
  const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  const sig = head[0] === 0x50 && head[1] === 0x4b;
  return sig && (head[2] === 0x03 || head[2] === 0x05 || head[2] === 0x07 || head[2] === 0x08);
}

export async function assertZipArchive(file: File): Promise<void> {
  if (!(await isZipArchive(file))) {
    throw new Error(
      "Please upload a Gerber package as .zip (PCB fab export). RAR is not supported for auto preview.",
    );
  }
}

type ZipEntry = { name: string; base: string; content: string };

/** Extraction limits (zip-bomb protection). Real fab exports are far below these. */
export const ZIP_LIMITS = {
  /** Outer zip + one level of nested zips (common "gerber.zip inside project.zip"). */
  maxDepth: 2,
  maxEntries: 400,
  /** Largest single decompressed file. */
  maxEntryBytes: 20 * 1024 * 1024,
  /** All decompressed files together, including nested archives. */
  maxTotalBytes: 120 * 1024 * 1024,
} as const;

export class ZipLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ZipLimitError";
  }
}

type Budget = { entries: number; bytes: number };

function interopDefault<T>(mod: T & { default?: T }): T {
  const m = mod as { default?: T };
  return (m.default ?? mod) as T;
}

/** Size recorded in the zip header (checked before inflating), when JSZip exposes it. */
function declaredSize(entry: unknown): number | null {
  const n = (entry as { _data?: { uncompressedSize?: number } })?._data?.uncompressedSize;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
}

function charge(budget: Budget, bytes: number, name: string) {
  if (bytes > ZIP_LIMITS.maxEntryBytes) {
    throw new ZipLimitError(`“${name}” is too large inside the ZIP (max 20 MB per file).`);
  }
  budget.bytes += bytes;
  if (budget.bytes > ZIP_LIMITS.maxTotalBytes) {
    throw new ZipLimitError("ZIP contents are too large to analyse (max 120 MB unpacked).");
  }
}

async function readEntriesFromZipBuffer(
  buffer: ArrayBuffer,
  prefix = "",
  depth = 1,
  budget: Budget = { entries: 0, bytes: 0 },
): Promise<ZipEntry[]> {
  const JSZip = interopDefault(await import("jszip"));
  const zip = await JSZip.loadAsync(buffer);
  const entries: ZipEntry[] = [];
  const nestedZipBuffers: { name: string; buffer: ArrayBuffer }[] = [];

  for (const [path, entry] of Object.entries(zip.files)) {
    if (entry.dir) continue;
    budget.entries += 1;
    if (budget.entries > ZIP_LIMITS.maxEntries) {
      throw new ZipLimitError(`ZIP has too many files (max ${ZIP_LIMITS.maxEntries}).`);
    }
    if (/__MACOSX|\.DS_Store|Thumbs\.db/i.test(path)) continue;
    const normalized = `${prefix}${path.replace(/\\/g, "/")}`;
    const base = normalized.split("/").pop() || normalized;
    if (!base || base.startsWith(".")) continue;

    const declared = declaredSize(entry);
    if (declared != null && declared > ZIP_LIMITS.maxEntryBytes) {
      throw new ZipLimitError(`“${base}” is too large inside the ZIP (max 20 MB per file).`);
    }

    if (/\.zip$/i.test(base)) {
      if (depth >= ZIP_LIMITS.maxDepth) continue; // ignore deeper nesting instead of recursing
      try {
        const inner = await entry.async("arraybuffer");
        charge(budget, inner.byteLength, base);
        nestedZipBuffers.push({ name: base, buffer: inner });
      } catch (e) {
        if (e instanceof ZipLimitError) throw e;
        // ignore broken nested zip
      }
      continue;
    }

    if (/\.(txt|doc|pdf|html?|png|jpe?g|gif|xlsx?|csv)$/i.test(base)) continue;

    try {
      const content = await entry.async("string");
      charge(budget, content.length, base);
      if (!content.trim()) continue;
      entries.push({ name: normalized, base, content });
    } catch (e) {
      if (e instanceof ZipLimitError) throw e;
      try {
        const content = await entry.async("binarystring");
        charge(budget, content.length, base);
        if (!content.trim()) continue;
        entries.push({ name: normalized, base, content });
      } catch (e2) {
        if (e2 instanceof ZipLimitError) throw e2;
        // skip
      }
    }
  }

  for (const nested of nestedZipBuffers) {
    const inner = await readEntriesFromZipBuffer(
      nested.buffer,
      `${nested.name}/`,
      depth + 1,
      budget,
    );
    entries.push(...inner);
  }

  return entries;
}

/** Unzip from raw bytes (server API + shared analyze path). */
export async function loadGerberZipEntriesFromBuffer(buffer: ArrayBuffer): Promise<ZipEntry[]> {
  const entries = await readEntriesFromZipBuffer(buffer);
  if (entries.length) return entries;
  throw new Error(
    "ZIP opened but no Gerber layer files found inside. Export all copper/mask/outline layers into one .zip.",
  );
}

/** Unzip outer .zip and any nested Gerber .zip inside (common fab export pattern). */
export async function loadGerberZipEntries(file: File): Promise<ZipEntry[]> {
  await assertZipArchive(file);
  return loadGerberZipEntriesFromBuffer(await file.arrayBuffer());
}
