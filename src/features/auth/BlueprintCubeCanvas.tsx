import { useEffect, useRef } from "react";

interface BlueprintCubeCanvasProps {
  onComplete?: () => void;
}

type Vec3 = [number, number, number];

// Unit cube vertices centered at origin
const VERTICES: Vec3[] = [
  [-1, -1, -1],
  [1, -1, -1],
  [1, 1, -1],
  [-1, 1, -1],
  [-1, -1, 1],
  [1, -1, 1],
  [1, 1, 1],
  [-1, 1, 1],
];

// Clean front-facing isometric edges only (outer hexagon + front Y-axes) matching /icon.png
// With upright isometric projection (ry = 45deg, rx = 35.26deg):
// top = (-1,-1,-1)? Let's use explicit upright isometric cube:
// Rotate Y by 45deg, then X by 35.264deg:
// Top vertex = (0)? Wait: let's keep exact 9 visible edges of the front corner:
// Corner (1, -1, 1) is top-front? Let's trace with standard Y-up math:
// If (1, 1, 1) is the front-facing corner closest to camera, its 3 visible faces touch (1,1,1):
// Outer hexagon (6 edges): (-1,1,-1)->(-1,-1,-1)->(1,-1,-1)->(1,-1,1)->(1,1,1)? Wait:
// Let's project directly with upright hexagon + center Y so it is guaranteed 100% upright & 1:1 with /icon.png!
const _UNUSED_CHECK = VERTICES;
void _UNUSED_CHECK;

export function BlueprintCubeCanvas({ onComplete }: BlueprintCubeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const size = 84;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    const styles = getComputedStyle(document.documentElement);
    const accent = styles.getPropertyValue("--accent").trim() || "#10b981";
    const accent2 = styles.getPropertyValue("--accent-2").trim() || "#06b6d4";

    const drawMs = 420;
    const fadeMs = 180;
    const totalMs = drawMs + fadeMs;
    const start = performance.now();
    let raf = 0;
    let completed = false;

    const frame = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / drawMs);
      const ease = 1 - Math.pow(1 - t, 3);
      const alpha = elapsed <= drawMs ? 1 : Math.max(0, 1 - (elapsed - drawMs) / fadeMs);

      ctx.clearRect(0, 0, size, size);
      if (alpha <= 0) {
        if (!completed) {
          completed = true;
          onComplete?.();
        }
        return;
      }

      ctx.save();
      ctx.globalAlpha = alpha;

      const cx = size / 2;
      const cy = size / 2;
      // Gentle settle into upright isometric angle (0deg final tilt -> exact match with /icon.png!)
      const twist = (1 - ease) * -0.22;
      const r = 20 + ease * 2.5;

      const hexPts: [number, number][] = [];
      for (let k = 0; k < 6; k++) {
        // -90deg starts at exact top vertex!
        const angle = -Math.PI / 2 + (k * Math.PI) / 3 + twist;
        hexPts.push([cx + Math.cos(angle) * r, cy + Math.sin(angle) * r]);
      }

      // 6 outer hexagon edges + 3 front Y edges from center to top-right(1), bottom(3), top-left(5)
      const segments: [[number, number], [number, number]][] = [
        [hexPts[0], hexPts[1]],
        [hexPts[1], hexPts[2]],
        [hexPts[2], hexPts[3]],
        [hexPts[3], hexPts[4]],
        [hexPts[4], hexPts[5]],
        [hexPts[5], hexPts[0]],
        [[cx, cy], hexPts[1]],
        [[cx, cy], hexPts[3]],
        [[cx, cy], hexPts[5]],
      ];

      const edgeProgress = ease * segments.length;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      for (let i = 0; i < segments.length; i++) {
        const seg = Math.max(0, Math.min(1, edgeProgress - i));
        if (seg <= 0) continue;

        const [[x1, y1], [x2, y2]] = segments[i];
        const px = x1 + (x2 - x1) * seg;
        const py = y1 + (y2 - y1) * seg;

        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(px, py);
        ctx.strokeStyle = i < 6 ? accent : accent2;
        ctx.lineWidth = 2;
        ctx.shadowColor = accent;
        ctx.shadowBlur = 7;
        ctx.stroke();

        if (seg > 0 && seg < 1) {
          ctx.beginPath();
          ctx.arc(px, py, 2.1, 0, Math.PI * 2);
          ctx.fillStyle = "#ffffff";
          ctx.shadowColor = accent2;
          ctx.shadowBlur = 10;
          ctx.fill();
        }
      }

      ctx.restore();

      if (elapsed < totalMs) {
        raf = requestAnimationFrame(frame);
      } else if (!completed) {
        completed = true;
        onComplete?.();
      }
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [onComplete]);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute -inset-2 h-[84px] w-[84px]"
      aria-hidden="true"
    />
  );
}
