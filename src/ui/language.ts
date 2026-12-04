import { useSyncExternalStore } from "react";

/** UI language for the onboarding tour (the rest of the UI is English for now) */
export type Language = "en" | "uk";

const STORAGE_KEY = "isometric-room-builder:language";
const listeners = new Set<() => void>();

const read = (): Language => {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "uk" ? "uk" : "en";
  } catch {
    return "en";
  }
};

let current: Language = read();

export const setLanguage = (language: Language) => {
  current = language;
  try {
    window.localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // ignore: the choice just won't be remembered
  }
  listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useLanguage = (): Language => useSyncExternalStore(subscribe, () => current);
