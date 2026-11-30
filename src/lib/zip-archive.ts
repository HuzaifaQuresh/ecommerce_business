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
    throw new Error("Please upload a Gerber package as .zip (PCB fab export). RAR is not supported for auto preview.");
  }
}

type ZipEntry = { name: string; base: string; content: string };

function interopDefault<T>(mod: T & { default?: T }): T {
  const m = mod as { default?: T };
  return (m.default ?? mod) as T;
}

async function readEntriesFromZipBuffer(buffer: ArrayBuffer, prefix = ""): Promise<ZipEntry[]> {
  const JSZip = interopDefault(await import("jszip"));
  const zip = await JSZip.loadAsync(buffer);
  const entries: ZipEntry[] = [];
  const nestedZipBuffers: { name: string; buffer: ArrayBuffer }[] = [];

  for (const [path, entry] of Object.entries(zip.files)) {
    if (entry.dir) continue;
    if (/__MACOSX|\.DS_Store|Thumbs\.db/i.test(path)) continue;
    const normalized = `${prefix}${path.replace(/\\/g, "/")}`;
    const base = normalized.split("/").pop() || normalized;
    if (!base || base.startsWith(".")) continue;

    if (/\.zip$/i.test(base)) {
      try {
        const inner = await entry.async("arraybuffer");
        nestedZipBuffers.push({ name: base, buffer: inner });
      } catch {
        // ignore broken nested zip
      }
      continue;
    }

    if (/\.(txt|doc|pdf|html?|png|jpe?g|gif|xlsx?|csv)$/i.test(base)) continue;

    try {
      const content = await entry.async("string");
      if (!content.trim()) continue;
      entries.push({ name: normalized, base, content });
    } catch {
      try {
        const content = await entry.async("binarystring");
        if (!content.trim()) continue;
        entries.push({ name: normalized, base, content });
      } catch {
        // skip
      }
    }
  }

  for (const nested of nestedZipBuffers) {
    const inner = await readEntriesFromZipBuffer(nested.buffer, `${nested.name}/`);
    entries.push(...inner);
  }

  return entries;
}

/** Unzip from raw bytes (server API + shared analyze path). */
export async function loadGerberZipEntriesFromBuffer(buffer: ArrayBuffer): Promise<ZipEntry[]> {
  const entries = await readEntriesFromZipBuffer(buffer);
  if (entries.length) return entries;
  throw new Error("ZIP opened but no Gerber layer files found inside. Export all copper/mask/outline layers into one .zip.");
}

/** Unzip outer .zip and any nested Gerber .zip inside (common fab export pattern). */
export async function loadGerberZipEntries(file: File): Promise<ZipEntry[]> {
  await assertZipArchive(file);
  return loadGerberZipEntriesFromBuffer(await file.arrayBuffer());
}
