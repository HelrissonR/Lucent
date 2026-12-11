import { useState } from "react";
import { Check, Search } from "lucide-react";
import { useI18n } from "../i18n";
import { iconStyleOf } from "../lib/organization";
import { libraryIcon, searchLibrary } from "../lib/iconLibrary";

const assets = import.meta.glob<string>("../assets/icon-library/*/*.svg", { eager: true, query: "?url", import: "default" });
export function LibraryIcon({ id, style, size = 28, className = "" }: { id: string; style?: string; size?: number; className?: string }) {
  const finish = iconStyleOf(style);
  const variant = finish === "original" ? "ios" : finish;
  const src = libraryIcon(id) ? assets[`../assets/icon-library/${variant}/${id}.svg`] : undefined;
  return src ? <img src={src} alt="" aria-hidden="true" draggable={false} className={`lb-library-image ${className}`} style={{ width: size, height: size }} /> : null;
}

/** All artwork and searching are local; selection is an allowlisted ID, never a URL. */
export function IconLibraryPicker({ selected, style, onSelect, onReset, onNative, disabled }: { selected?: string; style?: string; onSelect: (id: string) => void; onReset: () => void; onNative?: () => void; disabled?: boolean }) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const items = searchLibrary(query);
  return <div className="lb-icon-library" data-testid="icon-library">
    <div className="mb-2 flex gap-2"><button className="lb-icon-btn lb-focus px-2 py-1 text-[11px]" disabled={disabled} aria-pressed={!selected} onClick={onReset}>{t("organization.automaticIcon")}</button>{onNative && <button className="lb-icon-btn lb-focus px-2 py-1 text-[11px]" disabled={disabled} aria-pressed={selected === "native"} onClick={onNative}>{t("organization.nativeIcon")}</button>}</div>
    <label className="mb-2 flex items-center gap-2 rounded-lg px-2" style={{ background: "var(--lb-track)" }}><Search size={14} /><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("organization.searchIcons")} aria-label={t("organization.searchIcons")} className="lb-focus min-w-0 flex-1 bg-transparent py-2 text-[12px]" /></label>
    <div className="lb-icon-library-grid">{items.map((item) => <button key={item.id} type="button" title={item.name} aria-label={item.name} aria-pressed={selected === item.id} disabled={disabled} className="lb-focus relative flex flex-col items-center gap-1 rounded-lg p-2" style={{ background: selected === item.id ? "var(--lb-track)" : undefined }} onClick={() => onSelect(item.id)}><LibraryIcon id={item.id} style={style} size={36} /><span className="w-full truncate text-[9px]">{item.name.split(" / ")[0]}</span>{selected === item.id && <Check size={12} className="absolute end-0 top-0" />}</button>)}</div>
    {!items.length && <p className="py-3 text-[11px] lb-muted">{t("organization.noIcons")}</p>}
    <p className="mt-2 text-[10px] lb-faint">{t("organization.librarySource")}</p>
  </div>;
}
