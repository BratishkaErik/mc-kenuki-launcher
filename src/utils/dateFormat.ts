import { format, formatRelative, isThisYear } from "date-fns";
import { enUS, ru } from "date-fns/locale";
import { LangCode } from "../i18n";

function dateLocale(lang: LangCode) {
  return lang === "ru" ? ru : enUS;
}

export function formatNewsDate(iso: string, lang: LangCode): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pattern = isThisYear(date) ? "d MMMM" : "d MMMM yyyy";
  return format(date, pattern, { locale: dateLocale(lang) });
}

export function formatLastLaunch(
  iso: string | null | undefined,
  lang: LangCode,
  fallback: string
): string {
  if (!iso) return fallback;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return fallback;
  const rel = formatRelative(date, new Date(), { locale: dateLocale(lang) });
  return rel.charAt(0).toUpperCase() + rel.slice(1);
}
