import { ReactNode } from "react";
import { Surface, SurfaceElevation } from "./Surface";
import { Text } from "./Text";

export interface SectionCardProps {
  title?: string;
  headerRight?: ReactNode;
  elevation?: SurfaceElevation;
  className?: string;
  contentClassName?: string;
  children: ReactNode;
}

/**
 * Standard titled section card anchored on Surface (Elevation 2 by default).
 */
export function SectionCard({
  title,
  headerRight,
  elevation = 2,
  className = "",
  contentClassName = "",
  children,
}: SectionCardProps) {
  return (
    <Surface
      elevation={elevation}
      radius="card"
      glow={elevation >= 2}
      className={className}
      contentClassName={`flex flex-col gap-3 p-4 ${contentClassName}`}
    >
      {(title || headerRight) && (
        <div className="flex items-center justify-between gap-2">
          {title && (
            <Text as="h3" variant="title">
              {title}
            </Text>
          )}
          {headerRight}
        </div>
      )}
      {children}
    </Surface>
  );
}
