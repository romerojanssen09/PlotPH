"use client";

import { useSyncExternalStore } from "react";

export type CookieChoice = "unset" | "essential" | "maps";

const STORAGE_KEY = "plotph_cookie_consent_v1";
const listeners = new Set<() => void>();

function readChoice(): CookieChoice {
  if (typeof window === "undefined") return "unset";
  const val = window.localStorage.getItem(STORAGE_KEY);
  if (val === "essential" || val === "maps") return val;
  return "unset";
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function saveCookieChoice(choice: Exclude<CookieChoice, "unset">) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, choice);
  listeners.forEach((cb) => cb());
}

export function resetCookieChoice() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STORAGE_KEY);
  listeners.forEach((cb) => cb());
}

export function useCookieChoice(): CookieChoice {
  return useSyncExternalStore(subscribe, readChoice, () => "unset");
}
