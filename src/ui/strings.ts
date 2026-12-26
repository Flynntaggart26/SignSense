// Small interface-language helper. The choice is a preference only; no study
// content or sensor data is stored. English stays the default for compatibility.
export type UiLang = 'en' | 'tr';

const STORAGE_KEY = 'signsense:ui-lang';
const listeners = new Set<(lang: UiLang) => void>();

const read = (): UiLang => {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEY) === 'tr' ? 'tr' : 'en';
  } catch {
    return 'en';
  }
};

let current: UiLang = read();

export const getUiLang = (): UiLang => current;
export const isTurkish = (): boolean => current === 'tr';
export const t = (en: string, tr: string): string => (current === 'tr' ? tr : en);

const LANGUAGE_NAMES: Record<UiLang, Record<string, string>> = {
  en: {
    tr: 'Turkish', en: 'English', de: 'German', es: 'Spanish', fr: 'French', pt: 'Portuguese',
    ru: 'Russian', uk: 'Ukrainian', pl: 'Polish', nl: 'Dutch', cs: 'Czech', sk: 'Slovak',
    hu: 'Hungarian', sv: 'Swedish', no: 'Norwegian', da: 'Danish', fi: 'Finnish', ro: 'Romanian', el: 'Greek',
  },
  tr: {
    tr: 'Türkçe', en: 'İngilizce', de: 'Almanca', es: 'İspanyolca', fr: 'Fransızca', pt: 'Portekizce',
    ru: 'Rusça', uk: 'Ukraynaca', pl: 'Lehçe', nl: 'Felemenkçe', cs: 'Çekçe', sk: 'Slovakça',
    hu: 'Macarca', sv: 'İsveççe', no: 'Norveççe', da: 'Danca', fi: 'Fince', ro: 'Rumence', el: 'Yunanca',
  },
};

export const languageLabel = (lang: string): string => {
  const code = lang.split('-')[0].toLowerCase();
  return LANGUAGE_NAMES[current][code] ?? code.toUpperCase();
};

export const setUiLang = (lang: UiLang) => {
  const next: UiLang = lang === 'tr' ? 'tr' : 'en';
  if (next === current) return;
  current = next;
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, next);
  } catch {}
  for (const listener of [...listeners]) {
    try {
      listener(next);
    } catch {}
  }
};

export const onUiLangChange = (listener: (lang: UiLang) => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

// Reset only for isolated tests that mount the module repeatedly.
export const resetUiLangForTests = () => {
  current = read();
};
