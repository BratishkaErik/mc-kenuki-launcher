import { ReactNode } from "react";
import { Text } from "./Text";

export interface SettingRowProps {
  title: string;
  description?: string;
  monoDescription?: boolean;
  control: ReactNode;
  className?: string;
}

/**
 * Semantic settings row enforcing typographic hierarchy (70/40% contrast) and control alignment.
 */
export function SettingRow({
  title,
  description,
  monoDescription = false,
  control,
  className = "",
}: SettingRowProps) {
  return (
    <div className={`flex items-center justify-between gap-4 ${className}`}>
      <div className="min-w-0">
        <Text as="div" variant="body" className="font-medium">
          {title}
        </Text>
        {description && (
          <Text
            as="div"
            variant={monoDescription ? "code" : "meta"}
            className="mt-0.5 truncate text-[12px] text-[var(--text-muted)]"
            title={monoDescription ? description : undefined}
          >
            {description}
          </Text>
        )}
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-1.5">{control}</div>
    </div>
  );
}
