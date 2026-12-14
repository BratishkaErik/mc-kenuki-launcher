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
        className="pointer-events-none absolute inset-x-0 top-0 h-[310px] overflow-hidden transition-[opacity,filter] duration-300"
        style={{
          opacity: dimPanorama ? 0.22 : 1,
          filter: dimPanorama ? "blur(8px)" : "none",
          transform: `translate(${parallaxOffset.x}px, ${parallaxOffset.y}px)`,
          transitionTimingFunction: "var(--ease-out)",
        }}
      >
        {theme === "dark" ? (
          <svg
            className="-m-[2%] block h-[104%] w-[104%]"
            viewBox="0 0 800 310"
            preserveAspectRatio="xMidYMid slice"
          >
            <defs>
              <linearGradient id="skyDark" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" style={{ stopColor: "var(--pano-top)", stopOpacity: 0.85 }} />
                <stop offset="60%" style={{ stopColor: "var(--pano-mid)", stopOpacity: 0.42 }} />
                <stop offset="100%" stopColor="#07090e" stopOpacity="0.1" />
              </linearGradient>
              <radialGradient id="glowDark" cx="76%" cy="28%" r="38%">
                <stop offset="0%" style={{ stopColor: "var(--pano-glow)", stopOpacity: 0.48 }} />
                <stop offset="100%" stopColor="transparent" />
              </radialGradient>
            </defs>
            <rect width="800" height="310" fill="url(#skyDark)" />
            <rect width="800" height="310" fill="url(#glowDark)" />
            <path
              d="M0 245 L95 190 L170 220 L265 140 L355 185 L435 130 L545 195 L640 115 L740 170 L800 145 L800 310 L0 310 Z"
              fill="#0d131f"
              fillOpacity="0.65"
            />
            <path
              d="M0 272 L125 225 L220 250 L325 190 L450 240 L565 185 L685 230 L800 200 L800 310 L0 310 Z"
              fill="#080b12"
              fillOpacity="0.9"
            />
          </svg>
        ) : (
          <svg
            className="-m-[2%] block h-[104%] w-[104%]"
            viewBox="0 0 800 310"
            preserveAspectRatio="xMidYMid slice"
          >
            <defs>
              <linearGradient id="skyLight" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" style={{ stopColor: "var(--pano-l-top)", stopOpacity: 0.8 }} />
                <stop offset="55%" style={{ stopColor: "var(--pano-l-mid)", stopOpacity: 0.7 }} />
                <stop offset="100%" stopColor="#e2e8f0" stopOpacity="0.2" />
              </linearGradient>
            </defs>
            <rect width="800" height="310" fill="url(#skyLight)" />
            <path
              d="M0 245 L95 190 L170 220 L265 140 L355 185 L435 130 L545 195 L640 115 L740 170 L800 145 L800 310 L0 310 Z"
              style={{ fill: "var(--pano-l-hill)", fillOpacity: 0.45 }}
            />
            <path
              d="M0 272 L125 225 L220 250 L325 190 L450 240 L565 185 L685 230 L800 200 L800 310 L0 310 Z"
              fill="#94a3b8"
              fillOpacity="0.32"
            />
          </svg>
        )}
        <div
          className="absolute inset-0"
          style={{
            background: "linear-gradient(to bottom, transparent 22%, var(--win-bg) 96%)",
          }}
        />
      </div>

      {/* Seasonal Particles Canvas */}
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0" />
    </>
  );
}
