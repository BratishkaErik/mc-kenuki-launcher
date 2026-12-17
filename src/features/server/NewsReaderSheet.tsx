import { openUrl } from "@tauri-apps/plugin-opener";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { motion } from "motion/react";
import { Surface } from "../../components/ui/Surface";
import { LangCode } from "../../i18n";
import { NewsItem } from "../../types";
import { formatNewsDate } from "../../utils/dateFormat";

interface NewsReaderSheetProps {
  item: NewsItem;
  lang: LangCode;
  labels: {
    backToLaunch: string;
    openPortal: string;
  };
  onBack: () => void;
}

export function NewsReaderSheet({ item, lang, labels, onBack }: NewsReaderSheetProps) {
  const paragraphs = item.summary
    .split(/\n{2,}|\r\n\r\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <motion.section
      initial={{ opacity: 0, scale: 0.98, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98, y: 10 }}
      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
      className="flex min-h-0 flex-1 flex-col"
    >
      <Surface
        elevation={4}
        radius="modal"
        glow
        className="flex min-h-0 flex-1 flex-col"
        contentClassName="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5"
      >
      <div className="flex items-center justify-between border-b border-[var(--win-border)] pb-3">
        <button
          type="button"
          onClick={onBack}
          className="group inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--text-secondary)] transition-all duration-150 hover:text-[var(--text-primary)] active:scale-[0.97]"
        >
          <ArrowLeft className="h-4 w-4 transition-transform duration-200 ease-[var(--ease-out)] group-hover:-translate-x-0.5" />
          <span>{labels.backToLaunch}</span>
        </button>

        {item.url && (
          <button
            type="button"
            onClick={() => void openUrl(item.url!)}
            className="group inline-flex items-center gap-1.5 rounded-lg border border-[var(--win-border)] bg-[var(--pill-bg)] px-2.5 py-1 text-[12px] font-semibold text-[var(--text-secondary)] transition-all duration-150 hover:bg-[var(--pill-hover)] hover:text-[var(--text-primary)] active:scale-[0.97]"
          >
            <span>{labels.openPortal}</span>
            <ExternalLink className="h-3 w-3 opacity-80 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </button>
        )}
      </div>

      <article className="mx-auto flex w-full max-w-[58ch] flex-col gap-3 py-1">
        <header className="flex flex-col gap-1">
          <span className="tabular-nums text-[12px] font-medium text-[var(--text-muted)]">
            {formatNewsDate(item.publishedAt, lang)}
          </span>
          <h2 className="text-[20px] font-bold leading-7 tracking-tight text-[var(--text-primary)]">
            {item.title}
          </h2>
        </header>

        <div className="flex flex-col gap-3">
          {(paragraphs.length > 0 ? paragraphs : [item.summary]).map((para, i) => (
            <p
              key={i}
              className="select-text text-[14px] leading-[1.6] text-[var(--text-secondary)]"
            >
              {para}
            </p>
          ))}
        </div>
      </article>
      </Surface>
    </motion.section>
  );
}
