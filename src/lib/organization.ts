export type DockGroup = { id: string; name: string; icon?: string };
export const ICON_STYLES = ["original", "ios", "hyperos", "oneui", "macos"] as const;
export type IconStyle = typeof ICON_STYLES[number];
export function iconStyleOf(value: unknown): IconStyle { return ICON_STYLES.includes(value as IconStyle) ? value as IconStyle : "original"; }
export function groupsOf(value: unknown): DockGroup[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.flatMap((item) => {
    if (!item || typeof item.id !== "string" || !/^[a-zA-Z0-9_-]{1,64}$/.test(item.id) || typeof item.name !== "string" || !item.name.trim() || seen.has(item.id)) return [];
    seen.add(item.id);
    return [{ id: item.id, name: item.name.trim().slice(0, 32), ...(typeof item.icon === "string" && /^[a-z0-9-]{1,64}$/.test(item.icon) ? { icon: item.icon } : {}) }];
  }).slice(0, 12);
}
export function groupForApp(id: string, groups: DockGroup[], assignments: Record<string, string> | undefined): string | null {
  const group = assignments?.[id];
  return groups.some((g) => g.id === group) ? group! : null;
}
export function detachGroup<T extends { widgetId: string; groupId?: string; collectionId?: string }>(layout: T[], id: string): T[] {
  return layout.filter((item) => item.widgetId !== "collection" || item.collectionId !== id).map((item) => item.groupId === id ? { ...item, groupId: undefined } : item);
}
