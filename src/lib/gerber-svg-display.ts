/**
 * Gerber / pcb-stackup preview helpers. Stackup SVGs use masks, &lt;use&gt;, and
 * currentColor — render them as standalone rasterized images, not inline in the page DOM.
 */
const PREVIEW_MAX_PX = 900;

/** Pixel size for data-URL img — matches viewBox aspect ratio (not forced square). */
export function previewPixelSize(svg: string): { w: number; h: number } {
  const vbMatch = svg.match(/viewBox=["']([^"']+)["']/i);
  if (!vbMatch) return { w: PREVIEW_MAX_PX, h: PREVIEW_MAX_PX };
  const parts = vbMatch[1]
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  if (parts.length < 4 || !(parts[2] > 0) || !(parts[3] > 0)) {
    return { w: PREVIEW_MAX_PX, h: PREVIEW_MAX_PX };
  }
  const vbW = parts[2];
  const vbH = parts[3];
  if (vbW >= vbH) {
    return { w: PREVIEW_MAX_PX, h: Math.max(1, Math.round((PREVIEW_MAX_PX * vbH) / vbW)) };
  }
  return { w: Math.max(1, Math.round((PREVIEW_MAX_PX * vbW) / vbH)), h: PREVIEW_MAX_PX };
}

export function svgViewBoxAspect(svg: string): { w: number; h: number } | null {
  const vbMatch = svg.match(/viewBox=["']([^"']+)["']/i);
  if (!vbMatch) return null;
  const parts = vbMatch[1]
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  if (parts.length < 4 || !(parts[2] > 0) || !(parts[3] > 0)) return null;
  return { w: parts[2], h: parts[3] };
}

/** pcb-stackup SVGs rely on `<use xlink:href>` — normalize for modern SVG renderers. */
export function patchStackupSvgUseRefs(svg: string): string {
  return svg.replace(
    /<use\b([^>]*)\bxlink:href=(["']#[^"']+["'])([^>]*)\/?>/gi,
    (_m, before: string, href: string, after: string) => {
      if (/\bhref=/i.test(before + after)) return `<use${before}xlink:href=${href}${after}>`;
      return `<use${before}href=${href} xlink:href=${href}${after}>`;
    },
  );
}

/** In &lt;img&gt; mode, bake stackup CSS classes into explicit fill/stroke colors. */
export function bakePcbStackupCurrentColor(svg: string): string {
  const colorRules: Record<string, string> = {};
  const opacityRules: Record<string, number> = {};
  const ruleRe = /\.([a-zA-Z0-9_-]+)\s*\{([^}]+)\}/g;
  let m: RegExpExecArray | null;
  while ((m = ruleRe.exec(svg))) {
    const cls = m[1];
    const body = m[2];
    const color = body.match(/\bcolor:\s*([^;}\s]+)/)?.[1]?.trim();
    const opacity = body.match(/\bopacity:\s*([\d.]+)/)?.[1];
    if (color) colorRules[cls] = color;
    if (opacity) opacityRules[cls] = Number(opacity);
  }
  if (!Object.keys(colorRules).length) return svg;

  return svg.replace(/<(use|rect|g)\b[^>]*>/gi, (tag) => {
    const cls = tag.match(/class=["']([^"']+)["']/i)?.[1];
    if (!cls) return tag;
    const color = colorRules[cls];
    if (!color) return tag;
    let t = tag;
    if (/fill=["']currentColor["']/i.test(t))
      t = t.replace(/fill=["']currentColor["']/gi, `fill="${color}"`);
    if (/stroke=["']currentColor["']/i.test(t))
      t = t.replace(/stroke=["']currentColor["']/gi, `stroke="${color}"`);
    const op = opacityRules[cls];
    if (op != null && Number.isFinite(op) && !/\bfill-opacity=/i.test(t) && /fill="/i.test(t)) {
      t = t.replace(/\s*\/?>$/, ` fill-opacity="${op}"/>`);
    }
    return t;
  });
}

/** Fixed pixel dimensions for data-URL / img (not 100% which breaks raster sizing). */
export function prepareGerberSvgForRaster(svg: string): string {
  let markup = bakePcbStackupCurrentColor(patchStackupSvgUseRefs(svg));
  const vbMatch = markup.match(/viewBox=["']([^"']+)["']/i);
  const { w, h } = previewPixelSize(markup);
  const fallbackVb = vbMatch?.[1] ?? `0 0 ${w} ${h}`;

  return markup.replace(/<svg\b([^>]*)>/i, (_match, attrs: string) => {
    const cleaned = attrs.replace(/\s(width|height)=["'][^"']*["']/gi, "");
    const hasVb = /\bviewBox=/i.test(cleaned);
    const viewBoxAttr = hasVb ? "" : ` viewBox="${fallbackVb}"`;
    const hasXmlns = /\bxmlns=/i.test(cleaned);
    const xmlns = hasXmlns ? "" : ` xmlns="http://www.w3.org/2000/svg"`;
    return `<svg${cleaned}${xmlns}${viewBoxAttr} width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet">`;
  });
}

export function previewSvgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(prepareGerberSvgForRaster(svg))}`;
}

/** @deprecated Use previewSvgDataUrl — kept for callers that build markup manually. */
export function svgToPreviewUrl(svg: string): string {
  return previewSvgDataUrl(svg);
}

/** Inline-safe SVG for rare DOM embedding (responsive, keeps viewBox). */
export function prepareGerberSvgMarkup(svg: string): string {
  const vbMatch = svg.match(/viewBox=["']([^"']+)["']/i);
  const fallbackVb = vbMatch?.[1] ?? "0 0 100 100";
  return patchStackupSvgUseRefs(svg).replace(/<svg\b([^>]*)>/i, (_match, attrs: string) => {
    const cleaned = attrs.replace(/\s(width|height)=["'][^"']*["']/gi, "");
    const hasVb = /\bviewBox=/i.test(cleaned);
    const viewBoxAttr = hasVb ? "" : ` viewBox="${fallbackVb}"`;
    return `<svg${cleaned}${viewBoxAttr} width="100%" height="100%" preserveAspectRatio="xMidYMid meet" style="display:block;max-width:100%;max-height:100%">`;
  });
}

/** Force every layer SVG to the same viewBox so stacked &lt;img&gt; layers align. */
export function normalizeLayerSvgViewBox(svg: string, viewBox: string): string {
  // gerber-to-svg flips Y with translate(0, 2·minY + height) of *each layer's own* bounds.
  // Once every layer shares one viewBox, the flip must use that shared box too —
  // otherwise smaller layers land mirrored / offset against the stackup.
  const parts = viewBox
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  const flipY = parts.length >= 4 && parts.every(Number.isFinite) ? 2 * parts[1] + parts[3] : null;
  const withFlip =
    flipY == null
      ? svg
      : svg.replace(
          /transform=(["'])translate\(\s*0\s*,\s*-?[\d.]+\s*\)\s*scale\(\s*1\s*,\s*-1\s*\)\1/,
          `transform="translate(0,${flipY}) scale(1,-1)"`,
        );
  return withFlip.replace(/<svg\b([^>]*)>/i, (_m, attrs: string) => {
    const cleaned = attrs.replace(/\bviewBox=["'][^"']*["']/gi, "");
    return `<svg${cleaned} viewBox="${viewBox}">`;
  });
}

export function svgHasDrawableContent(svg: string | null | undefined): boolean {
  if (!svg?.trim()) return false;
  return /<(?:path|use|circle|rect|polygon|polyline)\b/i.test(svg);
}

/** Heuristic: stackup rendered as flat soldermask with no visible copper strokes. */
export function stackupSvgLikelyFlat(svg: string | null | undefined): boolean {
  if (!svg?.trim()) return true;
  if (/<path\b[^>]*\bd=["'][^"']{40,}/i.test(svg)) return false;
  if ((svg.match(/<use\b/gi)?.length ?? 0) >= 4) return false;
  return true;
}
