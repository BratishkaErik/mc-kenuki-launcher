import { HTMLAttributes, ReactNode } from "react";

export type SurfaceElevation = 0 | 1 | 2 | 3 | 4;
export type SurfaceRadius = "control" | "track" | "card" | "modal" | "pill";

const RADIUS_CLASS: Record<SurfaceRadius, string> = {
  control: "rounded-[var(--radius-control)]",
  track: "rounded-[var(--radius-track)]",
  card: "rounded-[var(--radius-card)]",
  modal: "rounded-[var(--radius-modal)]",
  pill: "rounded-full",
};

export interface SurfaceProps extends HTMLAttributes<HTMLDivElement> {
  elevation?: SurfaceElevation;
  radius?: SurfaceRadius;
  rim?: "default" | "strong" | "none";
  glow?: boolean;
  squircle?: boolean;
  contentClassName?: string;
  children: ReactNode;
}

/**
 * 4-layer surface primitive:
 * Carrier (shadow + isolation) -> Material (clip + backdrop) -> Atmosphere (rim + glow) -> Content.
 */
export function Surface({
  elevation = 2,
  radius = "card",
  rim = "default",
  glow = false,
  squircle = false,
  className = "",
  contentClassName = "",
  children,
  ...rest
}: SurfaceProps) {
  return (
    <div
      data-elevation={elevation}
      data-rim={rim === "strong" ? "strong" : undefined}
      data-squircle={squircle ? "true" : undefined}
      className={`ui-surface-carrier ${RADIUS_CLASS[radius]} ${className}`}
      {...rest}
    >
      <div className="ui-surface-material">
        {glow && <div aria-hidden="true" className="ui-surface-glow" />}
        {rim !== "none" && <div aria-hidden="true" className="ui-surface-rim" />}
        <div className={`ui-surface-content ${contentClassName}`}>{children}</div>
      </div>
    </div>
  );
}
