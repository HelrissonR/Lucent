import type { ReactNode } from "react";
import { iconStyleOf } from "../lib/organization";

/** Style the installed app's own artwork; these are inspired finishes, not proprietary icon packs. */
export function IconArtwork({ style, size, children }: { style?: string; size: number; children: ReactNode }) {
  return <span className="lb-icon-art" data-icon-style={iconStyleOf(style)} style={{ width: size, height: size }}>{children}</span>;
}
