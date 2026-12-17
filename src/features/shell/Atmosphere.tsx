import { useEffect, useRef } from "react";

interface AtmosphereProps {
  theme: "dark" | "light";
  dimPanorama: boolean;
  parallaxOffset: { x: number; y: number };
}

export function Atmosphere({ theme, dimPanorama, parallaxOffset }: AtmosphereProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) return;

    const month = new Date().getMonth(); // 0=Jan, 11=Dec
    const isWinter = month === 11 || month === 0 || month === 1;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    const particles = Array.from({ length: isWinter ? 34 : 24 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: isWinter ? Math.random() * 1.9 + 0.8 : Math.random() * 1.7 + 0.8,
      vy: isWinter ? Math.random() * 0.48 + 0.22 : -(Math.random() * 0.25 + 0.08),
      vx: (Math.random() - 0.5) * 0.3,
      a: Math.random() * 0.45 + 0.18,
      phase: Math.random() * Math.PI * 2,
      alt: Math.random() > 0.6,
    }));

    let rafId = 0;
    const tick = (t: number) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const st = getComputedStyle(document.documentElement);
      const rgb1 = st.getPropertyValue("--accent-rgb").trim() || "16, 185, 129";
      const rgb2 = st.getPropertyValue("--accent2-rgb").trim() || "6, 182, 212";
      const isLight = theme === "light";

      for (const p of particles) {
        p.y += p.vy;
        p.x += p.vx + Math.sin(t * 0.001 + p.phase) * 0.14;
        if (isWinter) {
          if (p.y > canvas.height + 10) {
            p.y = -10;
            p.x = Math.random() * canvas.width;
          }
        } else if (p.y < -10) {
          p.y = canvas.height + 10;
          p.x = Math.random() * canvas.width;
        }
        if (p.x < -10) p.x = canvas.width + 10;
        if (p.x > canvas.width + 10) p.x = -10;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        if (isWinter) {
          ctx.fillStyle = isLight
            ? `rgba(15, 23, 42, ${p.a * 0.28})`
            : `rgba(226, 232, 240, ${p.a * 0.85})`;
        } else {
          const rgb = p.alt ? rgb2 : rgb1;
          ctx.fillStyle = `rgba(${rgb}, ${isLight ? p.a * 0.65 : p.a})`;
        }
        ctx.fill();
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [theme]);

  return (
    <>
      {/* Ambient Radial Glow */}
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-500"
        style={{
          background:
            "radial-gradient(65% 55% at 15% 10%, rgba(var(--accent-rgb), 0.22), transparent 70%), radial-gradient(55% 50% at 88% 20%, rgba(var(--accent2-rgb), 0.18), transparent 70%)",
        }}
      />

      {/* Seamless Horizon Panorama */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[360px] overflow-hidden transition-[opacity,transform] duration-300"
        style={{
          opacity: dimPanorama ? 0.72 : 1,
          transform: `translate3d(${parallaxOffset.x}px, ${parallaxOffset.y}px, 0)`,
          transitionTimingFunction: "var(--ease-out)",
        }}
      >
        {theme === "dark" ? (
          <svg
            className="-m-[2%] block h-[104%] w-[104%]"
            viewBox="0 0 800 360"
            preserveAspectRatio="xMidYMid slice"
          >
            <defs>
              <linearGradient id="skyDark" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" style={{ stopColor: "var(--pano-top)", stopOpacity: 0.9 }} />
                <stop offset="55%" style={{ stopColor: "var(--pano-mid)", stopOpacity: 0.45 }} />
                <stop offset="100%" style={{ stopColor: "#07090e", stopOpacity: 0.12 }} />
              </linearGradient>
              <radialGradient id="glowDark" cx="76%" cy="24%" r="42%">
                <stop offset="0%" style={{ stopColor: "var(--pano-glow)", stopOpacity: 0.52 }} />
                <stop offset="100%" style={{ stopColor: "transparent" }} />
              </radialGradient>
            </defs>
            <rect width="800" height="360" fill="url(#skyDark)" />
            <rect width="800" height="360" fill="url(#glowDark)" />
            {/* Far atmospheric peaks */}
            <path
              d="M0 240 L85 182 L160 212 L255 128 L345 178 L435 112 L540 185 L645 98 L745 162 L800 138 L800 360 L0 360 Z"
              fill="#11192a"
              fillOpacity="0.52"
            />
            {/* Mid ridge */}
            <path
              d="M0 272 L105 215 L195 245 L295 168 L395 218 L505 152 L615 214 L720 158 L800 192 L800 360 L0 360 Z"
              fill="#0d131f"
              fillOpacity="0.72"
            />
            {/* Near foreground silhouette */}
            <path
              d="M0 302 L125 252 L220 278 L330 218 L455 268 L575 212 L690 256 L800 226 L800 360 L0 360 Z"
              fill="#080b12"
              fillOpacity="0.92"
            />
          </svg>
        ) : (
          <svg
            className="-m-[2%] block h-[104%] w-[104%]"
            viewBox="0 0 800 360"
            preserveAspectRatio="xMidYMid slice"
          >
            <defs>
              <linearGradient id="skyLight" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" style={{ stopColor: "var(--pano-l-top)", stopOpacity: 0.88 }} />
                <stop offset="55%" style={{ stopColor: "var(--pano-l-mid)", stopOpacity: 0.72 }} />
                <stop offset="100%" style={{ stopColor: "#dce5ee", stopOpacity: 0.2 }} />
              </linearGradient>
            </defs>
            <rect width="800" height="360" fill="url(#skyLight)" />
            {/* Far sunlit peaks */}
            <path
              d="M0 240 L85 182 L160 212 L255 128 L345 178 L435 112 L540 185 L645 98 L745 162 L800 138 L800 360 L0 360 Z"
              style={{ fill: "var(--pano-l-hill)", fillOpacity: 0.38 }}
            />
            {/* Mid ridge */}
            <path
              d="M0 272 L105 215 L195 245 L295 168 L395 218 L505 152 L615 214 L720 158 L800 192 L800 360 L0 360 Z"
              style={{ fill: "var(--pano-l-hill)", fillOpacity: 0.56 }}
            />
            {/* Near ridge */}
            <path
              d="M0 302 L125 252 L220 278 L330 218 L455 268 L575 212 L690 256 L800 226 L800 360 L0 360 Z"
              fill="#64748b"
              fillOpacity="0.28"
            />
          </svg>
        )}
        <div
          className="absolute inset-0"
          style={{
            background: "linear-gradient(to bottom, transparent 38%, var(--canvas-bg) 96%)",
          }}
        />
      </div>

      {/* Seasonal Particles Canvas */}
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0" />
    </>
  );
}
