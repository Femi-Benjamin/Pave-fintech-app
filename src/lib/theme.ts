import { useEffect, useState } from "react";

export type ThemePreference = "light" | "dark" | "system";

const STORAGE_KEY = "theme";
const EVENT = "pave-theme-change";

export function getThemePreference(): ThemePreference {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "light" || stored === "dark" || stored === "system") {
      return stored;
    }
  } catch {
    /* storage unavailable */
  }
  return "light";
}

export function resolveTheme(pref: ThemePreference): "light" | "dark" {
  if (pref !== "system") return pref;
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function applyTheme(pref: ThemePreference) {
  const resolved = resolveTheme(pref);
  const root = document.documentElement;
  root.classList.toggle("dark", resolved === "dark");
  root.style.colorScheme = resolved;
}

export function setThemePreference(pref: ThemePreference) {
  try {
    localStorage.setItem(STORAGE_KEY, pref);
  } catch {
    /* storage unavailable */
  }
  applyTheme(pref);
  window.dispatchEvent(new Event(EVENT));
}

/**
 * Applies the saved theme on every page load and keeps "Device" following the
 * phone's setting on every screen, not only while Settings is open.
 */
export function initTheme() {
  applyTheme(getThemePreference());
  window.matchMedia?.("(prefers-color-scheme: dark)").addEventListener?.("change", () => {
    if (getThemePreference() === "system") applyTheme("system");
  });
}

/** Reads and updates the saved theme; keeps "system" in sync with the device. */
export function useThemePreference() {
  const [pref, setPref] = useState<ThemePreference>(getThemePreference);

  useEffect(() => {
    const sync = () => setPref(getThemePreference());
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, []);

  return [pref, setThemePreference] as const;
}
