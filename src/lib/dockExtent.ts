/** Intrinsic content extent, independent of a currently constrained scroller. */
export function dockContentExtent(items: number[], gap: number, chrome: number, padding: number): number {
  const valid = items.filter((n) => Number.isFinite(n) && n > 0);
  return Math.ceil(valid.reduce((a, b) => a + b, 0) + Math.max(0, valid.length - 1) * Math.max(0, gap) + chrome + padding);
}
