import { useEffect, useRef, useState } from "react";
import type { GerberAnalysis } from "@/lib/gerber-analyze";
import { previewPixelSize, previewSvgDataUrl, svgHasDrawableContent } from "@/lib/gerber-svg-display";
import { cn } from "@/lib/utils";

type Props = {
  analysis: GerberAnalysis;
  thicknessLabel: string;
  className?: string;
};

type CameraPreset = "angle" | "top" | "bottom";

function parseThicknessMm(label: string): number {
  const n = Number.parseFloat(label);
  return Number.isFinite(n) && n > 0 ? n : 1.6;
}

/** Rasterize a board SVG (front or back render) to a canvas for use as a 3D texture. */
async function svgToCanvas(svg: string | null): Promise<HTMLCanvasElement | null> {
  if (!svg || !svgHasDrawableContent(svg)) return null;
  const { w, h } = previewPixelSize(svg);
  const img = new Image();
  img.decoding = "async";
  img.src = previewSvgDataUrl(svg);
  try {
    await img.decode();
  } catch {
    return null;
  }
  const scale = 2; // sharper texture
  const canvas = document.createElement("canvas");
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#1f6b3a";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/**
 * Interactive 3D board: the real front and back renders mapped onto a board of the
 * detected size and the selected thickness. Drag to rotate, scroll to zoom.
 */
export function Gerber3dPreview({ analysis, thicknessLabel, className }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const presetRef = useRef<(p: CameraPreset) => void>(() => {});
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [preset, setPreset] = useState<CameraPreset>("angle");

  useEffect(() => {
    const host = hostRef.current;
    if (!host || failed) return;

    let disposed = false;
    let frame = 0;
    let cleanup: (() => void) | undefined;
    setReady(false);

    const run = async () => {
      try {
        const THREE = await import("three");
        const { OrbitControls } = await import("three/examples/jsm/controls/OrbitControls.js");
        const [topCanvas, bottomCanvas] = await Promise.all([
          svgToCanvas(analysis.topSvg),
          svgToCanvas(analysis.bottomSvg),
        ]);
        if (disposed) return;

        const len = Math.max(1, analysis.lengthMm || 100);
        const wid = Math.max(1, analysis.widthMm || 100);
        const thick = parseThicknessMm(thicknessLabel);
        const w = host.clientWidth || 320;
        const h = host.clientHeight || 280;

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(35, w / h, 0.1, 10000);

        const makeFace = (canvas: HTMLCanvasElement | null, mirror: boolean) => {
          if (!canvas) {
            return new THREE.MeshStandardMaterial({ color: 0x1f6b3a, roughness: 0.6 });
          }
          const tex = new THREE.CanvasTexture(canvas);
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = 8;
          if (mirror) {
            // Back render is already mirrored; flip both axes so it reads like the 2D "Back side" view.
            tex.wrapS = THREE.RepeatWrapping;
            tex.wrapT = THREE.RepeatWrapping;
            tex.repeat.set(-1, -1);
          }
          return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0.05 });
        };

        // FR-4 edge colour; faces: +x, -x, +y (top), -y (bottom), +z, -z
        const edge = new THREE.MeshStandardMaterial({ color: 0xb9a86a, roughness: 0.8 });
        const topMat = makeFace(topCanvas, false);
        const bottomMat = makeFace(bottomCanvas, true);
        const materials = [edge, edge, topMat, bottomMat, edge, edge];
        const geom = new THREE.BoxGeometry(len, thick, wid);
        const board = new THREE.Mesh(geom, materials);
        scene.add(board);

        scene.add(new THREE.AmbientLight(0xffffff, 1.4));
        const key = new THREE.DirectionalLight(0xffffff, 1.6);
        key.position.set(len, Math.max(len, wid) * 1.5, wid);
        scene.add(key);
        const under = new THREE.DirectionalLight(0xffffff, 1.0);
        under.position.set(-len, -Math.max(len, wid) * 1.5, -wid);
        scene.add(under);

        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setSize(w, h, false);
        renderer.domElement.style.width = "100%";
        renderer.domElement.style.height = "100%";
        renderer.domElement.style.touchAction = "none";
        host.replaceChildren(renderer.domElement);

        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.dampingFactor = 0.08;
        controls.enablePan = false;
        const span = Math.max(len, wid);
        controls.minDistance = span * 0.6;
        controls.maxDistance = span * 5;
        controls.autoRotate = true;
        controls.autoRotateSpeed = 1.2;
        controls.addEventListener("start", () => {
          controls.autoRotate = false;
        });

        const dist = span * 1.45;
        presetRef.current = (p: CameraPreset) => {
          controls.autoRotate = false;
          if (p === "top") camera.position.set(0, dist, 0.001);
          else if (p === "bottom") camera.position.set(0, -dist, 0.001);
          else camera.position.set(dist * 0.55, dist * 0.7, dist * 0.65);
          camera.up.set(0, p === "angle" ? 1 : 0, p === "angle" ? 0 : -1);
          if (p === "bottom") camera.up.set(0, 0, -1);
          camera.lookAt(0, 0, 0);
          controls.update();
        };
        presetRef.current("angle");
        controls.autoRotate = true;

        const loop = () => {
          frame = requestAnimationFrame(loop);
          controls.update();
          renderer.render(scene, camera);
        };
        loop();
        setReady(true);

        const ro = new ResizeObserver(() => {
          const nw = host.clientWidth || w;
          const nh = host.clientHeight || h;
          camera.aspect = nw / nh;
          camera.updateProjectionMatrix();
          renderer.setSize(nw, nh, false);
        });
        ro.observe(host);

        cleanup = () => {
          cancelAnimationFrame(frame);
          ro.disconnect();
          controls.dispose();
          geom.dispose();
          for (const m of [edge, topMat, bottomMat]) {
            m.map?.dispose();
            m.dispose();
          }
          renderer.dispose();
        };
      } catch {
        if (!disposed) setFailed(true);
      }
    };

    void run();
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      cleanup?.();
    };
  }, [
    analysis.fileName,
    analysis.topSvg,
    analysis.bottomSvg,
    analysis.lengthMm,
    analysis.widthMm,
    thicknessLabel,
    failed,
  ]);

  if (failed) return null;

  const choose = (p: CameraPreset) => {
    setPreset(p);
    presetRef.current(p);
  };

  return (
    <div className={cn("overflow-hidden rounded-xl border border-slate-200 bg-white", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-3 py-2">
        <div>
          <p className="text-sm font-semibold text-[#0B192C]">3D preview</p>
          <p className="text-[11px] text-slate-500">
            {analysis.lengthMm} × {analysis.widthMm} mm · {thicknessLabel} thick · drag to rotate, scroll to
            zoom
          </p>
        </div>
        <div className="flex gap-1" role="group" aria-label="3D camera">
          {(
            [
              ["angle", "3D"],
              ["top", "Front"],
              ["bottom", "Back"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => choose(id)}
              aria-pressed={preset === id}
              className={cn(
                "rounded-md border px-2.5 py-1 text-xs font-semibold transition",
                preset === id
                  ? "border-[#0052B4] bg-[#0052B4] text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:border-[#0052B4]/50",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="relative bg-[radial-gradient(circle_at_50%_40%,#f8fafc,#cbd5e1)]">
        <div ref={hostRef} className="h-[280px] w-full cursor-grab active:cursor-grabbing sm:h-[340px]" />
        {!ready ? (
          <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-slate-500">
            Building 3D board…
          </p>
        ) : null}
      </div>
    </div>
  );
}
