import { Layers } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Popover, WidgetCard, WidgetBoundary } from "../components/ui";
import { LibraryIcon } from "../components/IconLibrary";
import { categoryLibraryIcon } from "../lib/iconLibrary";
import { useI18n } from "../i18n";
import { useSettings } from "../lib/hooks";
import { ipc, subscribe } from "../lib/ipc";
import { groupsOf } from "../lib/organization";
import { getWidget, sanitizeLayout } from "./WidgetRegistry";
import { PinnedRunningApps } from "./PinnedRunningApps";
import type { LayoutItem, WidgetProps } from "../types/lucent";

export function CollectionWidget({ instance, span, preview, onWidgetContextMenu }: WidgetProps) {
  const { t } = useI18n();
  const settings = useSettings();
  const group = groupsOf(settings?.dockGroups).find((g) => g.id === instance.collectionId);
  const anchor = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [layout, setLayout] = useState<LayoutItem[]>([]);
  useEffect(() => {
    if (preview) return;
    let live = true;
    let revised = false;
    void ipc.getLayout().then((items) => live && !revised && setLayout(sanitizeLayout(items))).catch(() => undefined);
    const off = subscribe("layout:changed", ({ layout: items }) => { revised = true; setLayout(sanitizeLayout(items)); });
    return () => { live = false; off(); };
  }, [preview]);
  useEffect(() => {
    window.dispatchEvent(new Event("lucent:group-visibility"));
    return () => { window.dispatchEvent(new Event("lucent:group-visibility")); };
  }, [open]);
  const wasOpen = useRef(open);
  useEffect(() => {
    // Close any nested flyouts before hiding the folder, while keeping timers alive.
    if (wasOpen.current && !open) window.dispatchEvent(new Event("blur"));
    wasOpen.current = open;
  }, [open]);
  const members = group ? layout.filter((item) => item.groupId === group?.id && item.widgetId !== "collection" && item.widgetId !== "apps" && !settings?.disabledModules?.includes(item.widgetId)) : [];
  const apps = group ? Object.values(settings?.appGroups ?? {}).filter((id) => id === group.id).length : 0;
  return <>
    <div data-collection={group?.id} className="h-full">
      <WidgetCard span={span} fit="icon" padded={false} className="lb-collection-card justify-center gap-1.5" cardRef={anchor} title={group?.name ?? t("organization.category")} onClick={() => !preview && setOpen((v) => !v)}>
        <span data-mag-icon=""><LibraryIcon id={categoryLibraryIcon(group?.name ?? "", group?.icon, settings?.iconStyle)} style={settings?.iconStyle} size={26} /></span>
        {span !== "1x1" && <span className="truncate font-semibold">{group?.name ?? t("organization.category")}</span>}
      </WidgetCard>
    </div>
    <Popover keepMounted anchor={anchor} open={open} onClose={() => setOpen(false)} width={390} testId="collection-flyout">
      <strong className="mb-3 block">{group?.name ?? t("organization.category")}</strong>
      <p className="mb-3 text-[11px] lb-muted">{t("organization.collectionHint")}</p>
      {open && group && apps > 0 && !settings?.disabledModules?.includes("apps") && <div className="mb-3 min-h-11 overflow-x-auto"><PinnedRunningApps instance={instance} span="auto" groupId={group.id} /></div>}
      <div className="flex flex-col gap-2">
        {members.map((item) => {
          const def = getWidget(item.widgetId);
          if (!def) return null;
          const Component = def.component;
          return <div key={item.instanceId} data-instance={item.instanceId} data-widget={item.widgetId} onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); onWidgetContextMenu?.(item.instanceId, e.clientX, e.clientY); }} className="flex h-11 min-w-0 items-center"><WidgetBoundary span={item.span}><Component instance={item} span={item.span} inCollection /></WidgetBoundary></div>;
        })}
      </div>
      {!members.length && !apps && <div className="flex items-center gap-2 py-3 text-[12px] lb-muted"><Layers size={18} />{t("organization.empty")}</div>}
    </Popover>
  </>;
}
