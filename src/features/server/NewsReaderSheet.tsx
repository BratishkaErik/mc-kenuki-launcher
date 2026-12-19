import { useState } from "react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { ChevronLeft, ChevronRight, ExternalLink, Pin, Play } from "lucide-react";
import { Button, Text } from "../../components/ui";
import { LangCode } from "../../i18n";
import { NewsItem } from "../../types";
import { formatNewsDate } from "../../utils/dateFormat";

interface NewsReaderSheetProps {
  item: NewsItem;
  lang: LangCode;
}

function renderInlineMarkdown(line: string): string {
  return line
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(
      /`([^`\n]+)`/g,
      '<code class="rounded bg-[var(--control-bg)] px-1 py-0.5 font-mono text-[0.9em] text-[var(--accent-text)]">$1</code>'
    )
    .replace(
      /\[([^\]]+)]\((https?:\/\/[^\s)]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener noreferrer" class="underline text-[var(--accent-text)]">$1</a>'
    )
    .replace(/\*\*(.+?)\*\*|__(.+?)__/g, "<strong>$1$2</strong>")
    .replace(/~~(.+?)~~/g, "<del>$1</del>")
    .replace(/(?<!\*)\*([^\s*][^*]*?)\*(?!\*)/g, "<em>$1</em>");
}

function renderMarkdownBlocks(source: string): string {
  const lines = source.replace(/\r\n/g, "\n").trim().split("\n");
  const blocks: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    const heading = /^(#{1,6})\s+(.+)$/.exec(line);
    if (heading) {
      blocks.push(
        `<h3 class="mt-3 text-[15px] font-semibold text-[var(--text-primary)] first:mt-0">${renderInlineMarkdown(
          heading[2].trim()
        )}</h3>`
      );
      i++;
      continue;
    }
    if (/^[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i])) {
        items.push(`<li>${renderInlineMarkdown(lines[i].replace(/^[-*]\s+/, ""))}</li>`);
        i++;
      }
      blocks.push(
        `<ul class="list-disc space-y-1 pl-5 text-[14px] leading-[1.6] text-[var(--text-secondary)]">${items.join("")}</ul>`
      );
      continue;
    }
    const para: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^#{1,6}\s+/.test(lines[i]) &&
      !/^[-*]\s+/.test(lines[i])
    ) {
      para.push(renderInlineMarkdown(lines[i]));
      i++;
    }
    blocks.push(
      `<p class="select-text text-[14px] leading-[1.6] text-[var(--text-secondary)]">${para.join("<br />")}</p>`
    );
  }
  return blocks.join("");
}

export function NewsReaderSheet({ item, lang }: NewsReaderSheetProps) {
  const attachments = item.attachments ?? [];
  const [index, setIndex] = useState(0);
  const [playingId, setPlayingId] = useState<string | null>(null);

  const safeIndex = Math.min(index, Math.max(0, attachments.length - 1));
  const current = attachments[safeIndex] ?? null;
  const hasMultiple = attachments.length > 1;
  const fullText = item.contentMd || item.summary;

  const go = (delta: number) => {
    setPlayingId(null);
    setIndex((prev) => (prev + delta + attachments.length) % attachments.length);
  };

  return (
    <article className="mx-auto flex w-full max-w-[60ch] flex-col gap-4 py-1">
      <header className="flex flex-col gap-1">
        <div className="flex items-center gap-2 text-[12px] text-[var(--text-muted)] tabular-nums">
          {item.isPinned && (
            <span className="inline-flex items-center gap-1 font-medium text-[var(--accent-text)]">
              <Pin className="h-3.5 w-3.5" aria-hidden="true" />
              {lang === "en" ? "Pinned" : "Закреплено"}
            </span>
          )}
          <Text variant="meta" className="tabular-nums font-medium">
            {formatNewsDate(item.publishedAt, lang)}
          </Text>
        </div>
        <Text as="h2" variant="heading" className="text-[20px] leading-7">
          {item.title}
        </Text>
      </header>

      {current && (
        <div className="space-y-2">
          <div className="relative aspect-[16/9] overflow-hidden rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--control-bg)]">
            {current.mediaType === "VIDEO" ? (
              playingId === current.id ? (
                <video
                  key={current.id}
                  src={current.url}
                  poster={current.thumbnailUrl ?? undefined}
                  controls
                  autoPlay
                  playsInline
                  className="h-full w-full bg-black object-contain"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setPlayingId(current.id)}
                  aria-label={lang === "en" ? "Play video" : "Воспроизвести видео"}
                  className="group relative flex h-full w-full items-center justify-center"
                >
                  {current.thumbnailUrl ? (
                    <img
                      src={current.thumbnailUrl}
                      alt={item.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="h-full w-full bg-[var(--control-bg)]" />
                  )}
                  <span className="absolute inset-0 bg-black/20" />
                  <span className="absolute flex h-12 w-12 items-center justify-center rounded-full border border-white/25 bg-black/55 text-white backdrop-blur-md">
                    <Play className="ml-0.5 h-5 w-5 fill-current" />
                  </span>
                </button>
              )
            ) : (
              <img
                src={current.url}
                alt={item.title}
                className="h-full w-full object-cover"
              />
            )}

            {hasMultiple && (
              <>
                <button
                  type="button"
                  onClick={() => go(-1)}
                  aria-label={lang === "en" ? "Previous" : "Предыдущее"}
                  className="absolute left-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/55 text-white backdrop-blur-md hover:bg-black/75"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => go(1)}
                  aria-label={lang === "en" ? "Next" : "Следующее"}
                  className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/55 text-white backdrop-blur-md hover:bg-black/75"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </>
            )}
          </div>

          {hasMultiple && (
            <div className="flex items-center justify-center gap-1.5">
              {attachments.map((att, idx) => (
                <button
                  key={att.id}
                  type="button"
                  aria-label={`${idx + 1} / ${attachments.length}`}
                  onClick={() => {
                    setPlayingId(null);
                    setIndex(idx);
                  }}
                  className={`h-1.5 rounded-full transition-[width,background-color] duration-200 ${
                    idx === safeIndex
                      ? "w-5 bg-[var(--accent)]"
                      : "w-1.5 bg-[var(--border-subtle)] hover:bg-[var(--text-muted)]"
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      )}

      <div
        className="flex flex-col gap-3"
        dangerouslySetInnerHTML={{ __html: renderMarkdownBlocks(fullText) }}
      />

      {item.url && (
        <div className="pt-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void openUrl(item.url!)}
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {lang === "en" ? "Open on website" : "Открыть на сайте"}
            </span>
          </Button>
        </div>
      )}
    </article>
  );
}
