import { SIZES } from "../engine/ThemeEngine";
import { folderGrid } from "../lib/folderGrid";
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
  const [viewport, setViewport] = useState({ width: window.innerWidth, height: window.innerHeight });
  useEffect(() => {
    if (!open) return;
    const measure = () => {
      const rect = anchor.current?.getBoundingClientRect();
      if (!rect) return;
      const edge = settings?.position;
      const width = edge === "left" ? window.innerWidth - rect.right - 20 : edge === "right" ? rect.left - 20 : window.innerWidth - 20;
      const height = edge === "top" ? window.innerHeight - rect.bottom - 20 : edge === "bottom" ? rect.top - 20 : window.innerHeight - 20;
      setViewport({width:Math.max(1,width),height:Math.max(1,height)});
    };
    measure();
    const observer = new ResizeObserver(measure);
    if (anchor.current) observer.observe(anchor.current);
    window.addEventListener("resize", measure);
    return () => { observer.disconnect(); window.removeEventListener("resize", measure); };
  }, [open,settings?.position,settings?.dockOffset]);
  const grid = folderGrid(apps, viewport.width, viewport.height, SIZES[settings?.size ?? "medium"].icon, !!members.length);
  return <>
    <div data-collection={group?.id} className="h-full">
      <WidgetCard span={span} fit="icon" padded={false} className="lb-collection-card justify-center gap-1.5" cardRef={anchor} title={group?.name ?? t("organization.category")} onClick={() => !preview && setOpen((v) => !v)}>
        <span data-mag-icon=""><LibraryIcon id={categoryLibraryIcon(group?.name ?? "", group?.icon, settings?.iconStyle)} style={settings?.iconStyle} size={26} /></span>
        {span !== "1x1" && <span className="truncate font-semibold">{group?.name ?? t("organization.category")}</span>}
      </WidgetCard>
    </div>
    <Popover keepMounted anchor={anchor} open={open} onClose={() => setOpen(false)} width={grid.width} testId="collection-flyout">
      <strong className="mb-2 block truncate" title={t("organization.collectionHint")}>{group?.name ?? t("organization.category")}</strong>
      {open && group && apps > 0 && !settings?.disabledModules?.includes("apps") && <div className="lc-folder"><PinnedRunningApps grid={grid} instance={instance} span="auto" groupId={group.id} /></div>}
      <div className="lb-thin-scroll flex flex-col gap-2 overflow-auto" style={{maxHeight:Math.max(52,viewport.height - 64 - Math.ceil(Math.min(apps,grid.capacity)/grid.cols)*grid.cell - (apps>grid.capacity?34:0))}}>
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
