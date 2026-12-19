import { useState } from "react";
import { Check, Search, FolderOpen, Gamepad2, BriefcaseBusiness, GraduationCap, Music, Film, Code2, Brush, MessageCircle, Camera, Wallet, Newspaper, Sparkles, CarFront, Bike, Globe, Mail, Calendar, FileText, Cloud, Wrench, Heart, Plane, ShoppingCart, House, type LucideIcon } from "lucide-react";
import { useI18n } from "../i18n";
import { packAsset, PACKS, packStyle, searchLibrary } from "../lib/iconLibrary";

const assets = import.meta.glob<string>("../assets/real-icon-packs/*/*.{svg,png}", { eager: true, query: "?url", import: "default" });
export function LibraryIcon({ id, style, size = 28, className = "" }: { id: string; style?: string; size?: number; className?: string }) {
  const asset = packAsset(id, style);
  const src = asset ? assets[`../assets/real-icon-packs/${asset.file}`] : undefined;
  if (!src) {
    const categories: Record<string, LucideIcon> = { "game-controller": Gamepad2, briefcase: BriefcaseBusiness, school: GraduationCap, "musical-notes": Music, film: Film, "code-slash": Code2, brush: Brush, chatbubbles: MessageCircle, camera: Camera, wallet: Wallet, newspaper: Newspaper, sparkles: Sparkles, "car-sport": CarFront, bicycle: Bike, globe: Globe, mail: Mail, calendar: Calendar, "document-text": FileText, cloud: Cloud, construct: Wrench, heart: Heart, airplane: Plane, cart: ShoppingCart, home: House };
    const Glyph = categories[id] ?? FolderOpen;
    return <Glyph size={size} className={className} aria-hidden="true" />;
  }
  if (packStyle(style) === "hyperos") return <span aria-hidden="true" className={`lb-library-image ${className}`} style={{ display: "inline-block", width: size, height: size, backgroundColor: "var(--lb-text)", maskImage: `url("${src}")`, maskSize: "contain", maskRepeat: "no-repeat", maskPosition: "center" }} />;
  return <img src={src} loading="lazy" decoding="async" alt="" aria-hidden="true" draggable={false} className={`lb-library-image ${className}`} style={{ width: size, height: size }} />;
}

/** All artwork and searching are local; selection is an allowlisted ID, never a URL. */
export function IconLibraryPicker({ selected, style, onSelect, onReset, onNative, disabled, category = false }: { selected?: string; style?: string; onSelect: (id: string) => void; onReset: () => void; onNative?: () => void; disabled?: boolean; category?: boolean }) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const items = searchLibrary(query).filter((item) => packAsset(item.id, style) || (category && !item.id.startsWith("logo-") && !item.id.startsWith("app-") && !item.id.startsWith("ios-") && !item.id.startsWith("hyper-") && !item.id.startsWith("oneui-")));
  const pack = PACKS[packStyle(style)];
  return <div className="lb-icon-library" data-testid="icon-library">
    <p className="mb-2 text-[11px] lb-muted">{pack.name} — {pack.count} {t("organization.packIcons")}</p>
    <div className="mb-2 flex gap-2"><button className="lb-icon-btn lb-focus px-2 py-1 text-[11px]" disabled={disabled} aria-pressed={!selected} onClick={onReset}>{t("organization.automaticIcon")}</button>{onNative && <button className="lb-icon-btn lb-focus px-2 py-1 text-[11px]" disabled={disabled} aria-pressed={selected === "native"} onClick={onNative}>{t("organization.nativeIcon")}</button>}</div>
    <label className="mb-2 flex items-center gap-2 rounded-lg px-2" style={{ background: "var(--lb-track)" }}><Search size={14} /><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("organization.searchIcons")} aria-label={t("organization.searchIcons")} className="lb-focus min-w-0 flex-1 bg-transparent py-2 text-[12px]" /></label>
    <div className="lb-icon-library-grid">{items.map((item) => <button key={item.id} type="button" title={item.name} aria-label={item.name} aria-pressed={selected === item.id} disabled={disabled} className="lb-focus relative flex flex-col items-center gap-1 rounded-lg p-2" style={{ background: selected === item.id ? "var(--lb-track)" : undefined }} onClick={() => onSelect(item.id)}><LibraryIcon id={item.id} style={style} size={36} /><span className="w-full truncate text-[9px]">{item.name.split(" / ")[0]}</span>{selected === item.id && <Check size={12} className="absolute end-0 top-0" />}</button>)}</div>
    {!items.length && <p className="py-3 text-[11px] lb-muted">{t("organization.noIcons")}</p>}
    <p className="mt-2 text-[10px] lb-faint">{t("organization.librarySource")}</p>
  </div>;
}
