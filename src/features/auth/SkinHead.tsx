import { useEffect, useRef } from "react";

interface SkinHeadProps {
  username: string;
  skinUrl?: string | null;
  size?: number;
  className?: string;
}

const DEFAULT_PALETTES = [
  {
    hair: "#3b2718",
    hairDark: "#2b1c10",
    skin: "#c59372",
    skinShadow: "#ad7c5c",
    eyeWhite: "#ffffff",
    pupil: "#493b7f",
    mouth: "#734632",
  },
  {
    hair: "#d7883f",
    hairDark: "#b66b27",
    skin: "#ecc2a1",
    skinShadow: "#d9ab88",
    eyeWhite: "#ffffff",
    pupil: "#35734e",
    mouth: "#a86f58",
  },
  {
    hair: "#1e2430",
    hairDark: "#12161e",
    skin: "#d8a886",
    skinShadow: "#bf8f6e",
    eyeWhite: "#ffffff",
    pupil: "#06b6d4",
    mouth: "#8a5a44",
  },
  {
    hair: "#5a3222",
    hairDark: "#432215",
    skin: "#9c6b4e",
    skinShadow: "#83563b",
    eyeWhite: "#ffffff",
    pupil: "#10b981",
    mouth: "#5e3826",
  },
];

function hashSeed(name: string): number {
  let h = 0;
  for (let i = 0; i < name.length; i++) {
    h = (h * 31 + name.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

function drawFallbackFace8x8(ctx: CanvasRenderingContext2D, seedName: string): void {
  const seed = hashSeed(seedName || "Steve");
  const palette = DEFAULT_PALETTES[seed % DEFAULT_PALETTES.length];
  const isAlexStyle = seed % 2 === 1;

  ctx.fillStyle = palette.skin;
  ctx.fillRect(0, 0, 8, 8);

  ctx.fillStyle = palette.skinShadow;
  ctx.fillRect(0, 6, 8, 2);
  ctx.fillRect(3, 5, 2, 1);

  ctx.fillStyle = palette.hair;
  ctx.fillRect(0, 0, 8, 2);
  ctx.fillRect(0, 2, 1, 2);
  ctx.fillRect(7, 2, 1, 2);
  if (isAlexStyle) {
    ctx.fillRect(5, 2, 2, 1);
    ctx.fillRect(6, 3, 2, 2);
  } else {
    ctx.fillRect(1, 2, 6, 1);
  }

  ctx.fillStyle = palette.hairDark;
  ctx.fillRect(0, 0, 8, 1);

  ctx.fillStyle = palette.eyeWhite;
  ctx.fillRect(1, 4, 2, 1);
  ctx.fillRect(5, 4, 2, 1);

  ctx.fillStyle = palette.pupil;
  ctx.fillRect(2, 4, 1, 1);
  ctx.fillRect(5, 4, 1, 1);

  ctx.fillStyle = palette.mouth;
  if (isAlexStyle) {
    ctx.fillRect(3, 6, 2, 1);
  } else {
    ctx.fillRect(2, 6, 4, 1);
  }
}

export function SkinHead({ username, skinUrl, size = 22, className = "" }: SkinHeadProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 8, 8);
    drawFallbackFace8x8(ctx, username);

    if (!skinUrl) return;

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (cancelled || !canvasRef.current) return;
      const drawCtx = canvasRef.current.getContext("2d");
      if (!drawCtx) return;
      const uv = img.width >= 64 ? img.width / 64 : 1;
      const faceSize = 8 * uv;
      drawCtx.imageSmoothingEnabled = false;
      drawCtx.clearRect(0, 0, 8, 8);
      // Base face (8, 8, 8, 8)
      drawCtx.drawImage(img, 8 * uv, 8 * uv, faceSize, faceSize, 0, 0, 8, 8);
      // Hat / overlay layer (40, 8, 8, 8)
      if (img.width >= 48 * uv && img.height >= 16 * uv) {
        drawCtx.drawImage(img, 40 * uv, 8 * uv, faceSize, faceSize, 0, 0, 8, 8);
      }
    };
    img.src = skinUrl;

    return () => {
      cancelled = true;
    };
  }, [username, skinUrl]);

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[6px] bg-[#090b10] ${className}`}
      style={{ width: size, height: size }}
      title={username}
    >
      <canvas
        ref={canvasRef}
        width={8}
        height={8}
        className="h-full w-full"
        style={{ imageRendering: "pixelated" }}
      />
    </span>
  );
}
