/** A failed Windows sample has total=0; never present it as an empty disk. */
export function storageUsage(free: number, total: number) {
  if (!Number.isFinite(free) || !Number.isFinite(total) || total <= 0 || free < 0 || free > total) return null;
  const used = total - free;
  const percent = (used / total) * 100;
  return { free, total, used, percent, low: percent > 90 };
}
