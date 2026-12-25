"use client";
import { useSyncExternalStore } from "react";
import { THEME_KEY as KEY } from "./theme-script";

/**
 * Light, dark, or whatever the device uses. Saved on this device only; Keizoku starts dark.
 * <html data-theme> is always "light" or "dark", and the palettes live in globals.css.
 */
export type Theme = "light" | "dark" | "system";

const BG = { light: "#f6f6f2", dark: "#141414" } as const;

const listeners = new Set<() => void>();

export function getTheme(): Theme {
  try {
    const t = localStorage.getItem(KEY);
    return t === "light" || t === "system" ? t : "dark";
  } catch {
    return "dark";
  }
}

export function resolvedTheme(): "light" | "dark" {
  const t = getTheme();
  return t === "system" ? (window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") : t;
}

/** Puts the current choice on the page and tells whoever is listening (the app's status bar). */
export function applyTheme() {
  const now = resolvedTheme();
  document.documentElement.dataset.theme = now;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", BG[now]);
  listeners.forEach((l) => l());
}

export function setTheme(t: Theme) {
  try {
    localStorage.setItem(KEY, t);
  } catch {
    // Private browsing: the choice lasts until the page closes.
  }
  applyTheme();
}

export function onTheme(l: () => void) {
  listeners.add(l);
  return () => void listeners.delete(l);
}

/** Applies the saved choice and follows the device while it's set to System. Call once at the root. */
export function startTheme() {
  applyTheme();
  const device = window.matchMedia("(prefers-color-scheme: light)");
  device.addEventListener("change", applyTheme);
  return () => device.removeEventListener("change", applyTheme);
}

export const useTheme = (): Theme => useSyncExternalStore(onTheme, getTheme, () => "dark");
