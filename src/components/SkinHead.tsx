import { useEffect, useRef, useState } from "react";

interface SkinHeadProps {
  username: string;
  skinUrl?: string | null;
  size?: number;
  className?: string;
}

const FALLBACK_COLORS = ["#10b981", "#06b6d4", "#f59e0b", "#8b5cf6", "#ec4899", "#3b82f6"];

function hashColor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) | 0;
  return FALLBACK_COLORS[Math.abs(h) % FALLBACK_COLORS.length];
}

export function SkinHead({ username, skinUrl, size = 22, className = "" }: SkinHeadProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setLoaded(false);
    if (!skinUrl) return;

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (cancelled || !canvasRef.current) return;
      const ctx = canvasRef.current.getContext("2d");
      if (!ctx) return;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, 8, 8);
      // Base face (8,8,8,8) + hat overlay (40,8,8,8)
      ctx.drawImage(img, 8, 8, 8, 8, 0, 0, 8, 8);
      ctx.drawImage(img, 40, 8, 8, 8, 0, 0, 8, 8);
      setLoaded(true);
    };
    img.onerror = () => {
      if (!cancelled) setLoaded(false);
    };
    img.src = skinUrl;

    return () => {
      cancelled = true;
    };
  }, [skinUrl]);

  const bg = hashColor(username);

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[6px] ${className}`}
      style={{ width: size, height: size, backgroundColor: loaded ? "transparent" : bg }}
      title={username}
    >
      <canvas
        ref={canvasRef}
        width={8}
        height={8}
        className="h-full w-full"
        style={{ imageRendering: "pixelated", display: loaded ? "block" : "none" }}
      />
      {!loaded && (
        <span
          className="font-bold text-white select-none"
          style={{ fontSize: Math.max(9, Math.round(size * 0.44)) }}
        >
          {username.slice(0, 2).toUpperCase()}
        </span>
      )}
    </span>
  );
}
