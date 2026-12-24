import { env } from '../config/env';
import {
  LEARNING_CATEGORIES,
  type CategorySelection,
  type ExtensionSettings,
} from '../types/learning';

const SETTINGS_STORAGE_KEY = 'learnmate_settings';

export const DEFAULT_SETTINGS: ExtensionSettings = {
  theme: 'light',
  defaultCategory: 'auto',
  apiBaseUrl: env.apiBaseUrl,
};

function normalizeCategorySelection(raw: unknown): CategorySelection {
  if (raw === 'auto') {
    return 'auto';
  }
  if (raw === 'Data Structures and Algorithms') {
    return 'DSA';
  }
  if (
    typeof raw === 'string' &&
    (LEARNING_CATEGORIES as readonly string[]).includes(raw)
  ) {
    return raw as CategorySelection;
  }
  return DEFAULT_SETTINGS.defaultCategory;
}

function hasChromeStorage(): boolean {
  return typeof chrome !== 'undefined' && Boolean(chrome.storage?.local);
}

/**
 * Reads extension settings from chrome.storage.local (with localStorage fallback in standalone Vite dev).
 */
export async function loadSettings(): Promise<ExtensionSettings> {
  if (hasChromeStorage()) {
    const result = await chrome.storage.local.get(SETTINGS_STORAGE_KEY);
    const stored = result[SETTINGS_STORAGE_KEY] as Partial<ExtensionSettings> | undefined;
    return {
      ...DEFAULT_SETTINGS,
      ...stored,
      defaultCategory: normalizeCategorySelection(stored?.defaultCategory),
    };
  }

  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_SETTINGS };
    }
    const parsed = JSON.parse(raw) as Partial<ExtensionSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      defaultCategory: normalizeCategorySelection(parsed.defaultCategory),
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

/**
 * Persists partial updates to extension settings in chrome.storage.local.
 */
export async function saveSettings(
  updates: Partial<ExtensionSettings>
): Promise<ExtensionSettings> {
  const current = await loadSettings();
  const next: ExtensionSettings = {
    ...current,
    ...updates,
    defaultCategory:
      updates.defaultCategory !== undefined
        ? normalizeCategorySelection(updates.defaultCategory)
        : current.defaultCategory,
  };

  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [SETTINGS_STORAGE_KEY]: next });
  } else {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
  }

  return next;
}
