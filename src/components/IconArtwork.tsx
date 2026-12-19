import type { ReactNode } from "react";


/** Style the installed app's own artwork; these are inspired finishes, not proprietary icon packs. */
export function IconArtwork({ size, children }: { style?: string; size: number; children: ReactNode }) {
  return <span className="lb-icon-art" data-icon-style="original" style={{ width: size, height: size }}>{children}</span>;
}
