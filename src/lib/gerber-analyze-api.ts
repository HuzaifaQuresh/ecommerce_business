import { analyzeGerberArchive, type GerberAnalysis } from "@/lib/gerber-analyze";

const MAX_BYTES = 50 * 1024 * 1024;

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "access-control-allow-origin": "*",
    },
  });
}

/** POST /api/gerber-analyze — server-side layers, size, JLC-style preview SVGs. */
export async function handleGerberAnalyze(request: Request): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "access-control-allow-origin": "*",
        "access-control-allow-methods": "POST, OPTIONS",
        "access-control-allow-headers": "content-type",
      },
    });
  }
  if (request.method !== "POST") {
    return json(405, { ok: false, error: "Method not allowed" });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json(400, { ok: false, error: "Invalid upload payload" });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return json(400, { ok: false, error: "Upload a Gerber .zip file" });
  }
  if (file.size <= 0) {
    return json(400, { ok: false, error: "File is empty" });
  }
  if (file.size > MAX_BYTES) {
    return json(400, { ok: false, error: "File must be 50MB or smaller" });
  }

  const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  const looksZip =
    /\.zip$/i.test(file.name) ||
    (head[0] === 0x50 && head[1] === 0x4b && (head[2] === 0x03 || head[2] === 0x05 || head[2] === 0x07));
  if (!looksZip) {
    return json(400, { ok: false, error: "Gerber auto-detect requires a .zip archive." });
  }

  try {
    const buffer = await file.arrayBuffer();
    const analysis: GerberAnalysis = await analyzeGerberArchive(buffer, file.name);
    return json(200, { ok: true, analysis });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Could not analyze Gerber ZIP";
    console.warn("gerber-analyze failed:", message);
    return json(422, { ok: false, error: message });
  }
}