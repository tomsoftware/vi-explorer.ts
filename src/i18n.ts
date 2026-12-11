import { createI18n } from 'vue-i18n';

export const supportedLocales = [
  { code: 'de', name: 'Deutsch' },
  { code: 'en', name: 'English' },
] as const;

export type SupportedLocale = typeof supportedLocales[number]['code'];

const supportedLocaleCodes = new Set<string>(supportedLocales.map(({ code }) => code));
const browserLanguage = typeof navigator !== 'undefined'
  ? navigator.language.split('-')[0]?.toLowerCase()
  : undefined;
export const initialLocale: SupportedLocale = supportedLocales.find(
  ({ code }) => code === browserLanguage
)?.code ?? 'en';

export const i18n = createI18n({
  legacy: false,
  locale: initialLocale,
  fallbackLocale: false,
  messages: {},
});

const loadedLocales = new Set<SupportedLocale>();

export function isSupportedLocale(locale: string): locale is SupportedLocale {
  return supportedLocaleCodes.has(locale);
}

export async function loadLocaleMessages(locale: SupportedLocale = initialLocale): Promise<void> {
  if (loadedLocales.has(locale)) {
    return;
  }

  const url = `${import.meta.env.BASE_URL}locales/${locale}.json`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to load localization file ${url}: ${response.status}`);
  }

  const translations: unknown = await response.json();
  if (typeof translations !== 'object' || translations === null) {
    throw new Error(`Invalid localization file: ${url}`);
  }

  if (Array.isArray(translations)) {
    throw new Error(`Invalid localization file: ${url}`);
  }

  i18n.global.setLocaleMessage(locale, translations);
  loadedLocales.add(locale);
}

export async function changeLocale(locale: SupportedLocale): Promise<void> {
  await loadLocaleMessages(locale);
  i18n.global.locale.value = locale;
}
