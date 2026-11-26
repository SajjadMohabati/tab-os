import fa from "../locales/fa.json";
import en from "../locales/en.json";

export type Locale = "fa" | "en";
export type LocaleDict = typeof fa;

export const locales: Record<Locale, LocaleDict> = {
  fa,
  en,
};

export function getLocale(lang: Locale): LocaleDict {
  return locales[lang] ?? fa;
}

export function fmt(
  template: string,
  params: Record<string, string | number>
): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) =>
    params[k] !== undefined ? String(params[k]) : `{${k}}`
  );
}
