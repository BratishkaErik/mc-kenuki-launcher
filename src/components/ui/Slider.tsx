import { CSSProperties } from "react";

export interface SliderProps {
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (next: number) => void;
  ariaLabel?: string;
  className?: string;
}

/**
 * Typed range slider styled consistently across Windows WebView2 and macOS WKWebView.
 */
export function Slider({
  min,
  max,
  step = 1,
  value,
  onChange,
  ariaLabel,
  className = "",
}: SliderProps) {
  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));

  return (
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      aria-label={ariaLabel}
      onChange={(e) => onChange(Number(e.target.value))}
      style={{ "--range-pct": `${pct}%` } as CSSProperties}
      className={`kenuki-range w-full ${className}`}
    />
  );
}
