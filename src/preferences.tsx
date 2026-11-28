import { createContext, useContext, useLayoutEffect, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { translators } from './messages';
import type { Language } from './messages';
import { formats, locales } from './time';

type Theme = 'light' | 'dark';
type Preferences = { language: Language; theme?: Theme };
const storageKey = 'green-current:preferences:v1';
const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');

function readPreferences(): Preferences {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
    return {
      language: saved?.language === 'pl' ? 'pl' : 'en',
      theme: saved?.theme === 'light' || saved?.theme === 'dark' ? saved.theme : undefined,
    };
  } catch {
    return { language: 'en' };
  }
}

function subscribeToTheme(notify: () => void) {
  systemTheme.addEventListener('change', notify);
  return () => systemTheme.removeEventListener('change', notify);
}

const PreferenceContext = createContext<{
  language: Language;
  theme: Theme;
  setLanguage: (language: Language) => void;
  toggleTheme: () => void;
} | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState(readPreferences);
  const systemDark = useSyncExternalStore(subscribeToTheme, () => systemTheme.matches);
  const theme = preferences.theme ?? (systemDark ? 'dark' : 'light');

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.lang = locales[preferences.language];
    root.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content',
      getComputedStyle(root).getPropertyValue('--canvas').trim(),
    );
    document.title = 'Green Current | ' + translators[preferences.language]('pageTitle');
    try {
      localStorage.setItem(storageKey, JSON.stringify(preferences));
    } catch {
      // Browsers with storage disabled can still change settings for this visit.
    }
  }, [preferences, theme]);

  return (
    <PreferenceContext value={{
      language: preferences.language,
      theme,
      setLanguage: (language) => setPreferences((current) => ({ ...current, language })),
      toggleTheme: () => setPreferences((current) => ({ ...current, theme: theme === 'dark' ? 'light' : 'dark' })),
    }}>
      {children}
    </PreferenceContext>
  );
}

export function usePreferences() {
  const preferences = useContext(PreferenceContext);
  if (!preferences) throw new Error('Missing preferences provider');
  return preferences;
}

export function useLocale() {
  const { language } = usePreferences();
  return { t: translators[language], format: formats[language] };
}
