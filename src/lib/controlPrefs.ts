import { useSyncExternalStore, useState, useEffect } from "react";

export const sections = ["radios", "tray", "audio", "light", "monitor", "status", "alerts"] as const;
export type Section = typeof sections[number];
export interface ControlPrefs {
  order: Section[];
  gap: number;
  hideOpenPins: boolean;
  opacity: number;
  island: boolean;
  devices: boolean;
  night: boolean;
  accent: boolean;
  wallpaper: boolean;
  tint?: string;
  softShadow: boolean;
}
export const defaults: ControlPrefs = {
  order: [...sections], gap: 12, hideOpenPins: false, opacity: 96, island: true,
  devices: false, night: false, wallpaper: false, accent: false, softShadow: true,
};
const key = "lucent.controls.v2";
export function normalizePrefs(input: unknown): ControlPrefs {
  const p = (input && typeof input === "object" ? input : {}) as Partial<ControlPrefs>;
  const result = { ...defaults };
  const valid = Array.isArray(p.order) ? p.order.filter(id => sections.includes(id)) : [];
  result.order = [...new Set([...valid, ...sections])];
  for (const k of ["hideOpenPins", "island", "devices", "night", "wallpaper", "accent", "softShadow"] as const)
    if (typeof p[k] === "boolean") result[k] = p[k];
  if (typeof p.tint === "string" && /^#[a-f0-9]{6}$/i.test(p.tint)) result.tint = p.tint;
  const clamp = (v: unknown, min: number, max: number, fallback: number) =>
    typeof v === "number" && Number.isFinite(v) ? Math.max(min, Math.min(max, Math.round(v))) : fallback;
  result.gap = clamp(p.gap, 4, 40, defaults.gap);
  result.opacity = clamp(p.opacity, 72, 100, defaults.opacity);
  return result;
}
function readPrefs() {
  try { return normalizePrefs(JSON.parse(localStorage.getItem(key) ?? "{}")); }
  catch { return defaults; }
}
let current = readPrefs();
const listeners = new Set<() => void>();
function refresh() {
  current = readPrefs();
  listeners.forEach(fn => fn());
}
if (typeof window !== "undefined") window.addEventListener("storage", e => {
  if (e.key === key || e.key === null) refresh();
});
export function savePrefs(patch: Partial<ControlPrefs>) {
  localStorage.setItem(key, JSON.stringify(normalizePrefs({ ...current, ...patch })));
  refresh();
}
export const controlPrefs = () => current;
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}
export function useControlPrefs() {
  return useSyncExternalStore(subscribe, controlPrefs);
}

export function useDayTheme(enabled: boolean) {
  const [hour, setHour] = useState(() => new Date().getHours());
  useEffect(() => {
    if (!enabled) return;
    const update = () => setHour(new Date().getHours());
    update();
    const timer = window.setInterval(update, 60_000);
    return () => window.clearInterval(timer);
  }, [enabled]);
  return enabled ? (hour >= 7 && hour < 19 ? "white" : "obsidian") : undefined;
}
