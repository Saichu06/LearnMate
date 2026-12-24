import { useCallback, useEffect, useState } from 'react';
import { loadSettings, saveSettings } from '../storage/settingsStorage';
import type { ThemeMode } from '../types/learning';

export interface UseThemeResult {
  theme: ThemeMode;
  toggleTheme: () => void;
}

/**
 * Manages the active light/dark theme for the LearnMate side panel,
 * syncing the CSS {@code dark} class on {@code <html>} and persisting the choice in chrome.storage.local.
 */
export function useTheme(): UseThemeResult {
  const [theme, setTheme] = useState<ThemeMode>('light');

  useEffect(() => {
    let active = true;

    loadSettings()
      .then((settings) => {
        if (active) {
          setTheme(settings.theme);
        }
      })
      .catch(() => {
        // Retain default light theme if settings cannot be read.
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemeMode = prev === 'light' ? 'dark' : 'light';
      void saveSettings({ theme: next });
      return next;
    });
  }, []);

  return { theme, toggleTheme };
}
