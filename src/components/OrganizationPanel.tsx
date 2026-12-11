import { AppWindow, FolderPlus, Trash2, X } from "lucide-react";
import { useState, type RefObject } from "react";
import { Popover } from "./ui";
import { IconLibraryPicker, LibraryIcon } from "./IconLibrary";
import { PACKS, packStyle, categoryLibraryIcon } from "../lib/iconLibrary";
import { useI18n } from "../i18n";
import { patchSettings, useSettings } from "../lib/hooks";
import { detachGroup, groupsOf, ICON_STYLES, iconStyleOf } from "../lib/organization";
import { errorMessage } from "../lib/ipc";
import type { LayoutItem } from "../types/lucent";

export function OrganizationPanel({ anchor, open, onClose, layout, persist }: { anchor: RefObject<HTMLElement | null>; open: boolean; onClose: () => void; layout: LayoutItem[]; persist: (items: LayoutItem[]) => void }) {
  const { t } = useI18n();
  const settings = useSettings();
  const groups = groupsOf(settings?.dockGroups);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [iconGroup, setIconGroup] = useState<string | null>(null);
  const [newIcon, setNewIcon] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const run = async (action: () => Promise<unknown>) => { if (busy) return; setBusy(true); setError(null); try { await action(); } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); } };
  const add = () => run(async () => {
    const label = name.trim().slice(0, 32);
    if (!label || groups.length >= 12 || groups.some((g) => g.name.toLocaleLowerCase() === label.toLocaleLowerCase())) throw new Error(t("organization.invalidName"));
    const id = `g-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    await patchSettings((s) => ({ ...s, dockGroups: [...groupsOf(s.dockGroups), { id, name: label, ...(newIcon ? { icon: newIcon } : {}) }] }));
    persist([...layout, { instanceId: `collection-${id}`, widgetId: "collection", collectionId: id, span: "2x1" }]);
    setName(""); setNewIcon(undefined); setIconGroup(null);
  });
  return <Popover anchor={anchor} open={open} onClose={onClose} width={390} testId="organization-panel">
    <div className="mb-3 flex items-center justify-between"><strong>{t("organization.manage")}</strong><button className="lb-icon-btn lb-focus p-1" onClick={onClose} aria-label={t("common.close")}><X size={16} /></button></div>
    <p className="mb-3 text-[11px] lb-muted">{t("organization.hint")}</p>
    <form className="mb-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); void add(); }}>
      <button type="button" className="lb-icon-btn lb-focus p-1" aria-label={t("organization.categoryIcon")} aria-expanded={iconGroup === "new"} onClick={() => setIconGroup(iconGroup === "new" ? null : "new")}><LibraryIcon id={categoryLibraryIcon(name, newIcon, settings?.iconStyle)} style={settings?.iconStyle} size={30} /></button>
      <input value={name} maxLength={32} aria-label={t("organization.groupName")} placeholder={t("organization.groupName")} className="lb-focus min-w-0 flex-1 rounded px-2 py-1.5" style={{ background: "var(--lb-track)" }} onChange={(e) => setName(e.target.value)} />
      <button type="submit" className="lb-icon-btn lb-focus px-2" disabled={busy || !name.trim() || groups.length >= 12}><FolderPlus size={16} />{t("organization.create")}</button>
    </form>
    {iconGroup === "new" && <IconLibraryPicker category selected={newIcon} style={settings?.iconStyle} onSelect={setNewIcon} onReset={() => setNewIcon(undefined)} disabled={busy} />}
    <ul className="mb-4 max-h-80 space-y-2 overflow-auto">
      {groups.map((group) => <li key={group.id}><div className="flex items-center gap-2">
        <button className="lb-icon-btn lb-focus p-1" aria-label={t("organization.categoryIconName", { name: group.name })} aria-expanded={iconGroup === group.id} onClick={() => setIconGroup(iconGroup === group.id ? null : group.id)}><LibraryIcon id={categoryLibraryIcon(group.name, group.icon, settings?.iconStyle)} style={settings?.iconStyle} size={30} /></button>
        <input defaultValue={group.name} key={group.name} maxLength={32} aria-label={t("organization.rename", { name: group.name })} className="lb-focus min-w-0 flex-1 rounded px-2 py-1" style={{ background: "var(--lb-card)" }} onBlur={(e) => {
          const label = e.target.value.trim().slice(0, 32);
          if (!label || label === group.name) return;
          void run(() => patchSettings((s) => ({ ...s, dockGroups: groupsOf(s.dockGroups).map((g) => g.id === group.id ? { ...g, name: label } : g) })));
        }} />
        <button className="lb-icon-btn lb-focus p-1.5" disabled={busy} aria-label={t("organization.remove", { name: group.name })} title={t("organization.remove", { name: group.name })} onClick={() => void run(async () => {
          await patchSettings((s) => ({ ...s, dockGroups: groupsOf(s.dockGroups).filter((g) => g.id !== group.id), appGroups: Object.fromEntries(Object.entries(s.appGroups ?? {}).filter(([, id]) => id !== group.id)) }));
          persist(detachGroup(layout, group.id));
        })}><Trash2 size={15} /></button>
      </div>{iconGroup === group.id && <div className="my-2"><IconLibraryPicker category selected={group.icon} style={settings?.iconStyle} disabled={busy} onSelect={(icon) => void run(() => patchSettings((s) => ({ ...s, dockGroups: groupsOf(s.dockGroups).map((g) => g.id === group.id ? { ...g, icon } : g) })))} onReset={() => void run(() => patchSettings((s) => ({ ...s, dockGroups: groupsOf(s.dockGroups).map((g) => g.id === group.id ? { ...g, icon: undefined } : g) })))} /></div>}</li>)}
    </ul>
    <strong className="mb-2 block">{t("organization.iconLibrary")}</strong>
    <p className="mb-2 text-[11px] lb-muted">{t("organization.iconHint")}</p>
    <div className="grid grid-cols-5 gap-1.5">
      {ICON_STYLES.map((style) => <button key={style} type="button" aria-pressed={iconStyleOf(settings?.iconStyle) === style} disabled={busy} className="lb-focus flex flex-col items-center gap-2 rounded-lg border px-1 py-3" style={{ borderColor: iconStyleOf(settings?.iconStyle) === style ? "var(--lb-accent)" : "transparent", background: "var(--lb-card)" }} onClick={() => void run(() => patchSettings((s) => ({ ...s, iconStyle: style })))}>
        {style === "original" ? <AppWindow size={34} /> : <LibraryIcon id="logo-youtube" style={style} size={34} />}
        <span className="text-[10px]">{style === "original" ? t("organization.original") : { ios: "iOS", hyperos: "HyperOS", oneui: "One UI", macos: "macOS" }[style]}</span>
      </button>)}
    </div>
    <p className="mt-2 text-[10px] lb-muted">{PACKS[packStyle(settings?.iconStyle)].name} — {PACKS[packStyle(settings?.iconStyle)].count} {t("organization.packIcons")}</p>
    {error && <p role="alert" className="mt-2 text-[11px]" style={{ color: "var(--lb-red)" }}>{error}</p>}
  </Popover>;
}
