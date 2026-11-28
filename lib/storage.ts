"use client";
import { useSyncExternalStore } from "react";
import type { Issue } from "./format";

// Per-browser conveniences only (settings, recent redacted reports). Raw text is never stored.
// Every read and write is guarded: storage can be blocked (private mode, disabled site data).

export type Settings = { slackWebhook: string; rules: string; githubRepo: string };
export type HistoryItem = { id: string; at: number; issue: Issue; redacted: string };

export const SETTINGS_KEY = "sharesafe.settings";
export const HISTORY_KEY = "sharesafe.history";
export const ONBOARDED_KEY = "sharesafe.onboarded";
export const DEFAULT_SETTINGS: Settings = { slackWebhook: "", rules: "", githubRepo: "" };
export const NO_HISTORY: HistoryItem[] = [];
const HISTORY_LIMIT = 8;

const EVT = "sharesafe:storage";
const cache = new Map<string, { raw: string | null; val: unknown }>();

// Returns a stable reference until the stored value changes (required by useSyncExternalStore).
export function getStored<T>(key: string, fallback: T): T {
  let raw: string | null = null;
  try { raw = localStorage.getItem(key); } catch { /* storage unavailable */ }
  const c = cache.get(key);
  if (c && c.raw === raw) return c.val as T;
  let val: unknown = fallback;
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      // Plain objects (settings) merge over defaults so new fields get a value.
      const isPlain = typeof fallback === "object" && fallback !== null && !Array.isArray(fallback);
      val = isPlain ? { ...fallback, ...parsed } : parsed;
    } catch { /* corrupt value: use the fallback */ }
  }
  cache.set(key, { raw, val });
  return val as T;
}

export function setStored<T>(key: string, value: T) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ }
  window.dispatchEvent(new Event(EVT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVT, cb);
    window.removeEventListener("storage", cb);
  };
}

export function useStored<T>(key: string, fallback: T, serverFallback: T = fallback) {
  const val = useSyncExternalStore(subscribe, () => getStored(key, fallback), () => serverFallback);
  return [val, (v: T) => setStored(key, v)] as const;
}

export const useSettings = () => useStored(SETTINGS_KEY, DEFAULT_SETTINGS);
export const useHistory = () => useStored(HISTORY_KEY, NO_HISTORY);

export function addToHistory(issue: Issue, redacted: string) {
  const item: HistoryItem = { id: crypto.randomUUID(), at: Date.now(), issue, redacted };
  setStored(HISTORY_KEY, [item, ...getStored(HISTORY_KEY, NO_HISTORY)].slice(0, HISTORY_LIMIT));
}
