import { Text } from "../../components/ui";
import { LangCode } from "../../i18n";
import { NewsItem } from "../../types";
import { formatNewsDate } from "../../utils/dateFormat";

interface NewsReaderSheetProps {
  item: NewsItem;
  lang: LangCode;
}

export function NewsReaderSheet({ item, lang }: NewsReaderSheetProps) {
  const paragraphs = item.summary
    .split(/\n{2,}|\r\n\r\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <article className="mx-auto flex w-full max-w-[58ch] flex-col gap-3 py-1">
      <header className="flex flex-col gap-1">
        <Text variant="meta" className="tabular-nums font-medium">
          {formatNewsDate(item.publishedAt, lang)}
        </Text>
        <Text as="h2" variant="heading" className="text-[20px] leading-7">
          {item.title}
        </Text>
      </header>

      <div className="flex flex-col gap-3">
        {(paragraphs.length > 0 ? paragraphs : [item.summary]).map((para, i) => (
          <Text
            key={i}
            as="p"
            variant="body"
            className="select-text text-[14px] leading-[1.6]"
          >
            {para}
          </Text>
        ))}
      </div>
    </article>
  );
}
