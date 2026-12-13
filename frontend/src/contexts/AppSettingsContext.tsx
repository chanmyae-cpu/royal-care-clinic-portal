import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  DAYPART_LABELS,
  SPECIALTY_LABELS,
  TRANSLATIONS,
  type Lang,
  type TranslationKeys,
} from '../i18n/translations';
import type { DaypartKey } from '../lib/timeFormat';

export type ThemeMode = 'light' | 'dark';

interface AppSettingsContextValue {
  theme: ThemeMode;
  toggleTheme: () => void;
  lang: Lang;
  setLang: (lang: Lang) => void;
  toggleLang: () => void;
  spatialFx: boolean;
  toggleSpatialFx: () => void;
  t: (key: TranslationKeys) => string;
  tSpecialty: (spec: string) => string;
  tDaypart: (daypart: DaypartKey) => string;
}

const THEME_STORAGE_KEY = 'rcc_theme_v2';
const LANG_STORAGE_KEY = 'rcc_lang_v2';
const SPATIAL_FX_STORAGE_KEY = 'rcc_spatial_fx_v1';

const AppSettingsContext = createContext<AppSettingsContextValue | null>(null);

export const AppSettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // Ignore
    }
    return 'light';
  });

  const [lang, setLangState] = useState<Lang>(() => {
    try {
      const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'en' || saved === 'my') return saved;
    } catch {
      // Ignore
    }
    return 'en';
  });

  const [spatialFx, setSpatialFx] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(SPATIAL_FX_STORAGE_KEY);
      if (saved === '0' || saved === 'false') return false;
      if (saved === '1' || saved === 'true') return true;
    } catch {
      // Ignore
    }
    return true;
  });

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
    document.body?.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore
    }
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang === 'my' ? 'my' : 'en';
    root.dataset.lang = lang;
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // Ignore
    }
  }, [lang]);

  useEffect(() => {
    document.documentElement.dataset.spatialFx = spatialFx ? 'on' : 'off';
    try {
      window.localStorage.setItem(SPATIAL_FX_STORAGE_KEY, spatialFx ? '1' : '0');
    } catch {
      // Ignore
    }
  }, [spatialFx]);

  const toggleTheme = () => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  const setLang = (next: Lang) => setLangState(next);
  const toggleLang = () => setLangState((prev) => (prev === 'en' ? 'my' : 'en'));
  const toggleSpatialFx = () => setSpatialFx((prev) => !prev);

  const t = (key: TranslationKeys): string => TRANSLATIONS[lang][key] ?? TRANSLATIONS.en[key];
  const tSpecialty = (spec: string): string => SPECIALTY_LABELS[spec]?.[lang] ?? spec;
  const tDaypart = (daypart: DaypartKey): string => DAYPART_LABELS[daypart][lang];

  return (
    <AppSettingsContext.Provider
      value={{
        theme,
        toggleTheme,
        lang,
        setLang,
        toggleLang,
        spatialFx,
        toggleSpatialFx,
        t,
        tSpecialty,
        tDaypart,
      }}
    >
      {children}
    </AppSettingsContext.Provider>
  );
};

export function useAppSettings(): AppSettingsContextValue {
  const ctx = useContext(AppSettingsContext);
  if (!ctx) {
    throw new Error('useAppSettings must be used inside AppSettingsProvider');
  }
  return ctx;
}
