// System telemetry & quick toggles: Wi-Fi / Bluetooth / Hotspot / Focus (DND) pills, live
// sparklines for CPU, RAM, GPU, CPU temperature, network, battery, free storage, keyboard layout.
// Clicking a hardware tile opens the system monitor flyout: the last minute in charts, per-core
// load, the apps using the most memory, VRAM and every fixed drive.

import {
  ArrowLeft, ChevronRight, SlidersHorizontal, X, Settings2, Leaf, Settings as Cog,
  ArrowDown,
  ArrowUp,
  BatteryCharging,
  BatteryFull,
  BatteryLow,
  BatteryMedium,
  Bluetooth,
  Check,
  Cpu,
  Gpu,
  HardDrive,
  Keyboard,
  MemoryStick,
  Moon,
  RadioTower,
  Thermometer,
  EthernetPort,
  Wifi,
  WifiOff,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { NewsPanelContent } from "./NewsWidget";
import { SidebarWidgets, SidebarPlayer } from "./SidebarCards";
import { BrightnessWidget } from "./BrightnessWidget";
import { HiddenTrayButton } from "./HiddenTrayButton";
import { Alerts, ControlTools, sampleAccent } from "./ControlTools";
import { savePrefs, useControlPrefs, type Section } from "../lib/controlPrefs";
import { VolumeWidget } from "./VolumeWidget";
import { BluetoothView, WifiView } from "../components/SystemMenu";
import { Popover, ProgressBar, Sparkline, StableValue, WidgetCard, usageColor } from "../components/ui";
import { useI18n, type Translate, type TranslationKey } from "../i18n";
import { formatBytesPerSecond, formatGb, formatPercent } from "../lib/format";
import { storageUsage } from "../lib/storage";
import { sharedFlight } from "../lib/widgetRequests";
import { errorMessage, ipc } from "../lib/ipc";
import { patchSettings, usePolled, usePreview, useSettings, useTelemetry } from "../lib/hooks";
import type { KeyboardLayoutEntry, SystemDetails, TelemetrySample, TopProcesses, WidgetProps } from "../types/lucent";

// ---------------------------------------------------------------- quick toggles

function TogglePill(props: { icon: LucideIcon; label: string; on: boolean | null; busy: boolean; onClick: () => void; showLabel: boolean; title?: string; expanded?: boolean }) {
  const { icon: Icon, label, on, busy, onClick, showLabel } = props;
  const { t } = useI18n();
  const unavailable = on === null;
  const title = props.title ?? (unavailable ? t("toggle.unavailable", { label }) : on ? t("toggle.on", { label }) : t("toggle.off", { label }));
  return (
    <button
      className="lb-icon-btn lb-focus flex h-full min-w-0 flex-1 flex-col gap-0.5 rounded-[10px]"
      title={title}
      aria-label={title}
      aria-expanded={props.expanded}
      disabled={unavailable || busy}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      style={{
        background: on ? "var(--lb-accent)" : "transparent",
        color: on ? "#fff" : unavailable ? "var(--lb-faint)" : "var(--lb-text)",
        opacity: busy ? 0.6 : 1,
      }}
    >
      <Icon size={15} strokeWidth={2.2} />
      {showLabel && <span className="max-w-full truncate px-0.5" style={{ fontSize: "calc(var(--lb-small) - 1px)", lineHeight: 1.1 }}>{label}</span>}
    </button>
  );
}

const radioActions = sharedFlight();

export type RadioKey = "wifi" | "bluetooth" | "hotspot";

/** Radio states from telemetry with optimistic toggling (Quick Toggles widget + Windows-button menu). */
export function useRadios() {
  const telemetry = useTelemetry();
  const { t } = useI18n();
  const preview = usePreview();
  const busy = useSyncExternalStore(radioActions.subscribe, radioActions.snapshot);
  // Positions set by a click, held until a sample agrees: the backend re-reads radios only every 5th
  // sample (10 s in eco mode), so a fixed 3 s hold bounced the switch back to the old state.
  const [optimistic, setOptimistic] = useState<Partial<Record<RadioKey, { on: boolean; at: number }>>>({});
  const last = telemetry[telemetry.length - 1];
  const radios = last?.radios ?? { wifi: null, bluetooth: null, hotspot: null };

  const state = (key: RadioKey) => optimistic[key]?.on ?? radios[key];
  const release = (keys: RadioKey[]) =>
    setOptimistic((o) => {
      const copy = { ...o };
      keys.forEach((k) => delete copy[k]);
      return copy;
    });

  // Telemetry is the source of truth again once it agrees, or after 15 s (Windows ignored the change).
  useEffect(() => {
    const settled = (Object.keys(optimistic) as RadioKey[]).filter((k) => radios[k] === optimistic[k]?.on || Date.now() - (optimistic[k]?.at ?? 0) > 15_000);
    if (settled.length > 0) release(settled);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `radios` is derived from `last`
  }, [last, optimistic]);

  const toggle = (key: RadioKey) => radioActions.run(key, async () => {
    if (preview || state(key) === null) return;
    const next = !state(key);
    setOptimistic((o) => ({ ...o, [key]: { on: next, at: Date.now() } }));
    try {
      if (key === "hotspot") await ipc.setHotspot(next);
      else await ipc.setRadio(key, next);
    } catch (err) {
      release([key]);
      void ipc.pushToast({ id: `toggle-${key}`, kind: "system", title: t("toggle.failed", { label: t(`toggle.${key}`) }), subtitle: errorMessage(err) });
    }
  });

  return { state, toggle, busy, last };
}

export function ControlCenterWidget(props: WidgetProps) {
  const { t } = useI18n();
  const preview = usePreview();
  const [failed, setFailed] = useState(false);
  const title = t("widget.control-center.name");
  return <WidgetCard fit="icon" className="justify-center" span={props.span} title={failed ? t("news.panelFailed") : title}
    onClick={() => !preview && !props.preview && void ipc.openWindow("controls").catch(() => setFailed(true))}>
    <SlidersHorizontal size={18} className="shrink-0" style={{ color: "var(--lb-accent)" }} />
    {props.span !== "1x1" && <span className="truncate font-semibold">{title}</span>}
  </WidgetCard>;
}

const close = () => void ipc.closeWindow("controls");

export function ControlSidebar() {
  const prefs = useControlPrefs();
  const settings = useSettings();
  const { t, lang } = useI18n();
  const [tab, setTab] = useState<"controls" | "news" | "widgets" | "tools">("controls");
  const [visited, setVisited] = useState(false);
  const news = !settings?.disabledModules.includes("news");
  const active = tab === "news" && !news ? "controls" : tab;
  useEffect(() => {
    if (!prefs.wallpaper) return;
    let alive = true;
    void sampleAccent().then(tint => { if (alive) savePrefs({tint}); }).catch(() => undefined);
    return () => { alive = false; };
  }, [prefs.wallpaper]);
  const customize = lang === "pt" ? "Personalizar" : "Customize";
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || active === "news") return;
      if (active === "tools") setTab("controls");
      else close();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [active]);
  useEffect(() => {
    if (settings?.disabledModules?.includes("control-center")) close();
  }, [settings?.disabledModules]);
  return <div className="lc-sidebar" data-testid="control-center"
    style={{ ["--panel-opacity" as string]: prefs.opacity + "%" }}>
    <header className="lc-header">
      <svg viewBox="0 0 32 32" aria-hidden="true" width="27" height="27" fill="var(--lb-accent)">
        <path d="M16 0 31 15H20L10.5 5.5Z"/><path opacity=".65" d="m32 16-15 15V20l9.5-9.5Z"/>
        <path d="M16 32 1 17h11l9.5 9.5Z"/><path opacity=".65" d="M0 16 15 1v11L5.5 21.5Z"/>
      </svg>
      <strong className="flex-1 text-xl">Lucent</strong>
      <button title={customize} aria-label={customize} aria-pressed={active === "tools"} onClick={() => setTab(active === "tools" ? "controls" : "tools")}><Settings2 size={18}/></button>
      <button title={t("settings.title")} aria-label={t("settings.title")} onClick={() => { void ipc.openWindow("settings"); close(); }}><Cog size={18}/></button>
      <button aria-label={t("common.close")} onClick={close}><X size={19}/></button>
    </header>
    <nav className="lc-tabs" aria-label="Lucent">
      <button aria-pressed={active === "controls"} onClick={()=>setTab("controls")}>{lang === "pt" ? "Controles" : "Controls"}</button>
      {news && <button aria-pressed={active === "news"} onClick={()=>{setVisited(true);setTab("news");}}>{t("widget.news.name")}</button>}
      <button aria-pressed={active === "widgets"} onClick={()=>setTab("widgets")}>Widgets</button>
    </nav>
    {visited && news && <div className="lc-news" hidden={active !== "news"}>
      <NewsPanelContent embedded active={active === "news"} span="2x1" instance={{instanceId:"news-central", widgetId:"news", span:"2x1"}}/>
    </div>}
    {active !== "news" && <div className="lc-scroll lb-thin-scroll" key={active}>
      {active === "tools" ? <ControlTools/> : active === "widgets" ? <SidebarWidgets/> : <ControlPanel/>}
    </div>}
  </div>;
}


function ControlPanel() {
  const prefs = useControlPrefs();
  const { t, lang } = useI18n();
  const history = useTelemetry();
  const { last, state, busy, toggle } = useRadios();
  const settings = useSettings();
  const [page, setPage] = useState<"home" | "wifi" | "bluetooth" | "monitor">("home");
  const back = () => setPage("home");
  const enabled = (id: string) => !settings?.disabledModules?.includes(id);
  const radios = enabled("quick-toggles");
  const monitor = ["cpu", "ram", "gpu", "cpu-temp", "storage", "network"].some(enabled);
  const network = last && networkStatus(last, t);
  const Battery = last ? batteryIcon(last) : BatteryFull;
  const tile = "lb-row lb-focus flex min-w-0 items-center gap-2 rounded-xl border-none p-3 text-start";
  const surface = { color: "var(--lb-text)" };

  if (radios && (page === "wifi" || page === "bluetooth")) {
    const View = page === "wifi" ? WifiView : BluetoothView;
    return <View onBack={back} radioOn={state(page)}
      radio={{ on: state(page), busy: busy !== null, onToggle: () => void toggle(page) }}
      openPage={uri => { close(); void ipc.openTarget(uri).catch(() => undefined); }} />;
  }

  const blocks: Record<Section, ReactNode> = {
    radios: radios && <div className="grid grid-cols-2 gap-2">
        {(["wifi", "bluetooth"] as const).map(key => {
          const Icon = key === "wifi" ? Wifi : Bluetooth;
          const label = t(`toggle.${key}`);
          const on = state(key);
          return <button key={key} className={tile+" lc-radio"} data-on={on === true} style={surface} onClick={() => setPage(key)}
            title={t(on === null ? "toggle.unavailable" : on ? "toggle.on" : "toggle.off", { label })}>
            <Icon size={18} style={{ color: on ? "var(--lb-accent)" : "var(--lb-faint)" }} />
            <span className="min-w-0 flex-1"><b className="block truncate">{label}</b>
              <small className="block truncate">{key === "wifi" && last?.networkType === "wifi" && last.networkAdapter ? last.networkAdapter : on === null ? "–" : on ? (lang === "pt" ? "Ativado" : "On") : (lang === "pt" ? "Desativado" : "Off")}</small>
            </span><ChevronRight size={14} />
          </button>;
        })}
        <div className="col-span-2 flex h-11 gap-2">
          <TogglePill icon={RadioTower} label={t("toggle.hotspot")} on={state("hotspot")} busy={busy !== null} showLabel onClick={() => void toggle("hotspot")} />
          <TogglePill icon={Leaf} label={lang === "pt" ? "Economia" : "Eco"} on={settings?.ecoMode ?? false} busy={!settings} showLabel onClick={() => void patchSettings(s => ({ ...s, ecoMode: !s.ecoMode }))} />
          <TogglePill icon={Moon} label={t("toggle.focus")} on={settings?.doNotDisturb ?? false} busy={false} showLabel
            onClick={() => void patchSettings(s => ({ ...s, doNotDisturb: !s.doNotDisturb }))} />
        </div>
      </div>,
    status: (enabled("network") || enabled("battery")) && <div className="grid gap-2">
      {enabled("network") && <div className="lc-card lc-stat" title={network?.text}>
        {network ? <network.icon size={17}/> : <Wifi size={17}/>}<span>{t("metric.network")}</span>
        {last && <><ArrowDown size={14}/>{formatBytesPerSecond(last.netDownBps)}<ArrowUp size={14}/>{formatBytesPerSecond(last.netUpBps)}</>}
      </div>}
      {enabled("battery") && <div className="lc-card lc-stat">
        <Battery size={19} style={{ color:"var(--lb-green)" }}/><span>{t("metric.battery")}</span>
        {last ? METRICS.battery.format(last,t) : "–"}
      </div>}
    </div>,
    monitor: monitor && <button className="lc-metrics" onClick={()=>setPage("monitor")}>
      <strong>{lang === "pt" ? "Desempenho" : t("monitor.title")}</strong>
      <span className="mt-2 grid grid-cols-3 gap-2">
        {(["cpuPercent","ramPercent","gpuPercent"] as const).map((key,i)=>{
          const values = history.map(sample=>sample[key]).filter((v): v is number => v !== null);
          const value = last?.[key];
          return <span key={key} className="lc-card">
            <small>{["CPU","RAM","GPU"][i]}</small>
            <b className="block tabular-nums">{value == null ? "–" : formatPercent(value)}</b>
            <Sparkline values={values} width={88+i} height={26} max={100} color={["var(--lb-accent)","var(--lb-purple)","var(--lb-green)"][i]}/>
          </span>;
        })}
      </span>
    </button>,
    audio: enabled("volume") && <VolumeWidget span="1x1" instance={{ instanceId: "controls-volume", widgetId: "volume", span: "1x1" }} inline />,
    light: enabled("brightness") && <BrightnessWidget inline span="2x1" instance={{ instanceId: "controls-brightness", widgetId: "brightness", span: "2x1" }} />,
    tray: enabled("hidden-tray") && <HiddenTrayButton inline span="auto" instance={{ instanceId: "controls-tray", widgetId: "hidden-tray", span: "auto" }} />,
    alerts: <Alerts />,
  };

  if (page === "monitor" && monitor) return <div className="lc-stack">
    <button className="lc-card flex items-center gap-2" onClick={back}><ArrowLeft size={16}/>{t("setup.back")}</button>
    <SystemMonitorPanel history={history} open />
  </div>;
  return <div className="lc-stack">
    {prefs.order.map(id => blocks[id] && <div key={id} data-control={id} className="lb-control-block">{blocks[id]}</div>)}
    {enabled("media") && <SidebarPlayer/>}
  </div>;
}

export function QuickTogglesWidget({ span }: WidgetProps) {
  const { t } = useI18n();
  const settings = useSettings();
  const preview = usePreview();
  const { state, toggle, busy, last } = useRadios();
  const cardRef = useRef<HTMLDivElement | null>(null);
  // Left click on Wi-Fi / Bluetooth opens its list (radio switch in the header), like Windows' quick settings.
  // `panel` outlives `open` so the list stays drawn while the flyout closes.
  const [panel, setPanel] = useState<"wifi" | "bluetooth">("wifi");
  const [open, setOpen] = useState(false);
  const show = (kind: "wifi" | "bluetooth") => {
    if (preview) return;
    setOpen((o) => !(o && panel === kind));
    setPanel(kind);
  };
  const openPage = (uri: string) => {
    setOpen(false);
    void ipc.openTarget(uri).catch(() => undefined);
  };
  const radio = (key: "wifi" | "bluetooth") => ({ on: state(key), busy: busy !== null, onToggle: () => void toggle(key) });

  const showLabel = span === "3x1";
  // Network pill: icon + tooltip follow the active connection; the click opens the Wi-Fi list.
  const networkType = last?.networkType ?? "wifi";
  const adapter = last?.networkAdapter ?? null;
  const network =
    networkType === "ethernet"
      ? { icon: EthernetPort, label: adapter ?? "Ethernet", title: t("network.ethernet", { name: adapter ?? "Ethernet" }) }
      : networkType === "disconnected"
        ? { icon: WifiOff, label: t("toggle.wifi"), title: `${t("network.offline")} · ${state("wifi") ? t("toggle.on", { label: t("toggle.wifi") }) : t("toggle.off", { label: t("toggle.wifi") })}` }
        : { icon: Wifi, label: t("toggle.wifi"), title: adapter ? t("network.wifi", { name: adapter }) : undefined };
  return (
    <>
    <WidgetCard span={span} cardRef={cardRef} padded={false} className="gap-1 p-1">
      <TogglePill
        icon={network.icon}
        label={network.label}
        title={network.title}
        on={state("wifi")}
        busy={busy !== null}
        onClick={() => show("wifi")}
        showLabel={showLabel}
        expanded={open && panel === "wifi"}
      />
      <TogglePill icon={Bluetooth} label={t("toggle.bluetooth")} on={state("bluetooth")} busy={busy !== null} onClick={() => show("bluetooth")} showLabel={showLabel} expanded={open && panel === "bluetooth"} />
      <TogglePill icon={RadioTower} label={t("toggle.hotspot")} on={state("hotspot")} busy={busy !== null} onClick={() => void toggle("hotspot")} showLabel={showLabel} />
      <TogglePill
        icon={Moon}
        label={t("toggle.focus")}
        on={settings?.doNotDisturb ?? false}
        busy={false}
        showLabel={showLabel}
        onClick={() => !preview && void patchSettings((s) => ({ ...s, doNotDisturb: !s.doNotDisturb }))}
      />
    </WidgetCard>
    <Popover anchor={cardRef} open={open} onClose={() => setOpen(false)} width={320} testId="radio-flyout">
      {panel === "wifi" ? (
        <WifiView radioOn={state("wifi")} openPage={openPage} radio={radio("wifi")} />
      ) : (
        <BluetoothView radioOn={state("bluetooth")} openPage={openPage} radio={radio("bluetooth")} />
      )}
    </Popover>
    </>
  );
}

// ---------------------------------------------------------------- hardware metrics

interface MetricSpec {
  icon: LucideIcon;
  label: TranslationKey;
  color: string;
  value: (s: TelemetrySample) => number | null;
  format: (s: TelemetrySample, t: Translate) => ReactNode;
  max?: (s: TelemetrySample) => number;
}

function batteryIcon(s: TelemetrySample): LucideIcon {
  if (s.charging) return BatteryCharging;
  const p = s.batteryPercent ?? 100;
  return p > 70 ? BatteryFull : p > 30 ? BatteryMedium : BatteryLow;
}

/** Network tile: the connection it measures (Wi-Fi, Ethernet or offline), icon + tooltip. */
function networkStatus(s: TelemetrySample, t: Translate): { icon: LucideIcon; text: string } {
  const name = s.networkAdapter;
  if (s.networkType === "ethernet") return { icon: EthernetPort, text: t("network.ethernet", { name: name ?? "Ethernet" }) };
  if (s.networkType === "disconnected") return { icon: WifiOff, text: t("network.offline") };
  return { icon: Wifi, text: name ? t("network.wifi", { name }) : t("toggle.wifi") };
}

/** The widest reading each 1x1 capsule can show, so its value slot never grows (see `StableValue`). */
const WIDEST = { cpuPercent: 100, gpuPercent: 100, ramUsedGb: 88.8, cpuTempC: 100, netDownBps: 999.9 * 2 ** 20, netUpBps: 999.9 * 2 ** 20, batteryPercent: 100 } as TelemetrySample;

const METRICS: Record<string, MetricSpec> = {
  cpu: { icon: Cpu, label: "metric.cpu", color: "var(--lb-accent)", value: (s) => s.cpuPercent, format: (s) => formatPercent(s.cpuPercent), max: () => 100 },
  ram: {
    icon: MemoryStick,
    label: "metric.ram",
    color: "var(--lb-purple)",
    value: (s) => s.ramUsedGb,
    format: (s) => formatGb(Number(s.ramUsedGb.toFixed(1))),
    max: (s) => s.ramTotalGb,
  },
  gpu: {
    icon: Gpu,
    label: "metric.gpu",
    color: "var(--lb-green)",
    value: (s) => s.gpuPercent,
    format: (s) => (s.gpuPercent === null ? "–" : formatPercent(s.gpuPercent)),
    max: () => 100,
  },
  temp: {
    icon: Thermometer,
    label: "metric.temp",
    color: "var(--lb-amber)",
    value: (s) => s.cpuTempC,
    format: (s) => (s.cpuTempC === null ? "–" : `${Math.round(s.cpuTempC)}°C`),
  },
  network: {
    icon: ArrowDown,
    label: "metric.network",
    color: "var(--lb-green)",
    value: (s) => s.netDownBps,
    format: (s) => (
      <span className="flex flex-col leading-[1.05]" style={{ fontSize: "var(--lb-small)" }}>
        <span className="flex items-center gap-0.5">
          <ArrowDown size={9} />
          {formatBytesPerSecond(s.netDownBps)}
        </span>
        <span className="flex items-center gap-0.5 lb-muted">
          <ArrowUp size={9} />
          {formatBytesPerSecond(s.netUpBps)}
        </span>
      </span>
    ),
  },
  battery: {
    icon: BatteryFull,
    label: "metric.battery",
    color: "var(--lb-green)",
    value: (s) => s.batteryPercent,
    format: (s, t) => (s.batteryPercent === null ? t("metric.plugged") : formatPercent(s.batteryPercent)),
    max: () => 100,
  },
  storage: {
    icon: HardDrive,
    label: "metric.storage",
    color: "var(--lb-accent)",
    value: (s) => s.diskFreeGb,
    format: (s) => formatGb(s.diskFreeGb),
    max: (s) => s.diskTotalGb,
  },
};

const GIB = 1024 ** 3;

/** Flyout data, refreshed every 2 s while it is open. */
function useSystemDetails(open: boolean): SystemDetails | null {
  const [details, setDetails] = useState<SystemDetails | null>(null);
  useEffect(() => {
    if (!open) return;
    let alive = true;
    const load = () => void ipc.systemDetails().then((d) => alive && setDetails(d)).catch(() => undefined);
    load();
    const timer = window.setInterval(load, 2000);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [open]);
  return details;
}

function MonitorBlock(props: { icon: LucideIcon; color: string; title: string; value: ReactNode; children: ReactNode; wide?: boolean }) {
  const { icon: Icon, color, title, value, children, wide } = props;
  return (
    <section className={`min-w-0 rounded-[8px] p-2.5 ${wide ? "col-span-2" : ""}`} style={{ background: "var(--lb-card)" }}>
      <header className="mb-1.5 flex items-center gap-1.5">
        <Icon size={13} strokeWidth={2.4} style={{ color }} className="shrink-0" />
        <span className="truncate text-[11.5px] font-semibold">{title}</span>
        <span className="ms-auto shrink-0 text-[11.5px] font-semibold tabular-nums">{value}</span>
      </header>
      {children}
    </section>
  );
}

const CHART_W = 168;

/** « Libérer la RAM »: trims other apps' working sets (not the foreground app); shows what was freed. */
function ClearRamButton() {
  const { t } = useI18n();
  const [state, setState] = useState<"idle" | "busy" | number>("idle");
  useEffect(() => {
    if (typeof state !== "number") return;
    const timer = window.setTimeout(() => setState("idle"), 4000);
    return () => window.clearTimeout(timer);
  }, [state]);
  const run = () => {
    setState("busy");
    void ipc.clearRam().then((bytes) => setState(bytes), () => setState("idle"));
  };
  return (
    <button
      type="button"
      data-testid="clear-ram"
      disabled={state === "busy"}
      onClick={run}
      className="ms-auto shrink-0 rounded-[6px] px-2 py-0.5 text-[10.5px] font-semibold disabled:opacity-60"
      style={{ background: "var(--lb-track)", color: "var(--lb-text)" }}
      aria-live="polite"
    >
      {state === "busy" ? t("monitor.clearing") : typeof state === "number" ? t("monitor.cleared", { size: formatGb(state / GIB) }) : t("monitor.clearRam")}
    </button>
  );
}

/** « Moniteur système »: the last minute of telemetry plus a 2 s details snapshot. */
function SystemMonitorPanel({ history, open }: { history: TelemetrySample[]; open: boolean }) {
  const { t } = useI18n();
  const details = useSystemDetails(open);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [latencyState, setLatencyState] = useState<"idle" | "checking" | "failed">("idle");
  const last = history[history.length - 1];
  const testLatency = () => {
    if (latencyState === "checking") return;
    setLatencyState("checking");
    void ipc.networkLatency()
      .then((value) => {
        setLatencyMs(value);
        setLatencyState("idle");
      })
      .catch(() => {
        setLatencyMs(null);
        setLatencyState("failed");
      });
  };
  if (!last) return <div className="py-6 text-center text-[12px] lb-muted">{t("common.loading")}</div>;
  const series = (f: (s: TelemetrySample) => number | null) => history.map(f).filter((v): v is number => v !== null);
  const cores = details?.cores ?? [];
  const topMax = details?.topMemory[0]?.bytes ?? 1;
  return (
    <div data-testid="system-monitor">
      <div className="mb-2 flex items-baseline justify-between">
        <span className="font-semibold">{t("monitor.title")}</span>
        <span className="text-[11px] lb-faint">{t("monitor.lastMinute")}</span>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <MonitorBlock icon={Cpu} color="var(--lb-accent)" title={t("metric.cpu")} value={formatPercent(last.cpuPercent)}>
          <Sparkline values={series((s) => s.cpuPercent)} width={CHART_W} height={34} max={100} />
          {cores.length > 0 && (
            <div className="mt-1.5 flex h-[22px] items-end gap-[2px]" role="img" aria-label={t("monitor.cores", { n: cores.length })} title={t("monitor.cores", { n: cores.length })}>
              {cores.map((c, i) => (
                <span key={i} className="min-w-[2px] flex-1 rounded-[2px]" style={{ height: `${Math.max(8, c)}%`, background: usageColor(c, "var(--lb-accent)") }} />
              ))}
            </div>
          )}
        </MonitorBlock>
        <MonitorBlock icon={MemoryStick} color="var(--lb-purple)" title={t("metric.ram")} value={`${formatGb(last.ramUsedGb)} / ${formatGb(last.ramTotalGb)}`}>
          <Sparkline values={series((s) => s.ramUsedGb)} width={CHART_W} height={34} color="var(--lb-purple)" max={last.ramTotalGb} />
          <div className="mt-1.5 flex items-center gap-2 text-[10.5px] tabular-nums lb-faint">
            <span>{formatPercent(last.ramPercent)}</span>
            <ClearRamButton />
          </div>
        </MonitorBlock>
        {last.gpuPercent !== null && (
          <MonitorBlock icon={Gpu} color="var(--lb-green)" title={details?.gpuName ?? t("metric.gpu")} value={formatPercent(last.gpuPercent)}>
            <Sparkline values={series((s) => s.gpuPercent)} width={CHART_W} height={34} color="var(--lb-green)" max={100} />
            {last.vramUsedGb !== null && last.vramTotalGb !== null && (
              <div className="mt-1.5">
                <ProgressBar value={(last.vramUsedGb / last.vramTotalGb) * 100} color="var(--lb-green)" height={4} />
                <div className="mt-1 text-[10.5px] tabular-nums lb-faint">{t("monitor.vram", { used: formatGb(last.vramUsedGb), total: formatGb(last.vramTotalGb) })}</div>
              </div>
            )}
          </MonitorBlock>
        )}
        <MonitorBlock
          icon={ArrowDown}
          color="var(--lb-green)"
          title={t("metric.network")}
          value=""
        >
          <Sparkline values={series((s) => s.netDownBps)} width={CHART_W} height={20} color="var(--lb-green)" />
          <div className="mt-1">
            <Sparkline values={series((s) => s.netUpBps)} width={CHART_W} height={14} color="var(--lb-accent)" />
          </div>
          <div className="mt-1.5 flex items-center gap-2 text-[10.5px] tabular-nums">
            <span className="flex items-center gap-0.5" style={{ color: "var(--lb-green)" }}><ArrowDown size={10} strokeWidth={2.6} />{formatBytesPerSecond(last.netDownBps)}</span>
            <span className="flex items-center gap-0.5" style={{ color: "var(--lb-accent)" }}><ArrowUp size={10} strokeWidth={2.6} />{formatBytesPerSecond(last.netUpBps)}</span>
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <span className="min-w-0 truncate text-[10px] tabular-nums lb-faint" aria-live="polite">
              {latencyMs !== null ? t("network.latencyMs", { ms: latencyMs }) : latencyState === "failed" ? t("network.latencyFailed") : ""}
            </span>
            <button
              type="button"
              disabled={latencyState === "checking"}
              onClick={testLatency}
              className="shrink-0 rounded-[6px] border-none px-1.5 py-1 text-[10px] font-semibold disabled:opacity-60"
              style={{ background: "var(--lb-track)", color: "var(--lb-text)" }}
            >
              {latencyState === "checking" ? t("network.testingLatency") : latencyState === "failed" ? t("network.retryLatency") : t("network.testLatency")}
            </button>
          </div>
        </MonitorBlock>
        <MonitorBlock icon={MemoryStick} color="var(--lb-purple)" title={t("monitor.topApps")} value="" wide>
          {details ? (
            <ul className="flex flex-col gap-1">
              {details.topMemory.map((p) => (
                <li key={p.name} className="flex items-center gap-2 text-[11.5px]">
                  <span className="w-[120px] shrink-0 truncate" title={p.processes > 1 ? `${p.name} (${p.processes})` : p.name}>{p.name}</span>
                  <span className="h-[4px] min-w-0 flex-1 overflow-hidden rounded-full" style={{ background: "var(--lb-track)" }}>
                    <span className="block h-full rounded-full" style={{ width: `${(p.bytes / topMax) * 100}%`, background: "var(--lb-purple)" }} />
                  </span>
                  <span className="w-[56px] shrink-0 text-end tabular-nums lb-muted">{formatGb(p.bytes / GIB)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="text-[11px] lb-faint">{t("common.loading")}</div>
          )}
        </MonitorBlock>
        <MonitorBlock icon={HardDrive} color="var(--lb-accent)" title={t("monitor.disks")} value="" wide>
          <ul className="flex flex-col gap-1.5">
            {(details?.drives ?? [{ root: "", freeGb: last.diskFreeGb, totalGb: last.diskTotalGb }]).map((d) => {
              const usage = storageUsage(d.freeGb, d.totalGb);
              const used = usage?.percent ?? 0;
              return (
                <li key={d.root || "system"} className="flex items-center gap-2 text-[11.5px]">
                  <span className="w-[22px] shrink-0 font-semibold">{d.root}</span>
                  <span className="min-w-0 flex-1">
                    <ProgressBar value={used} color={used > 90 ? "var(--lb-red)" : "var(--lb-accent)"} height={4} />
                  </span>
                  <span className="shrink-0 tabular-nums lb-muted">{usage ? t("storage.freeOf", { free: formatGb(d.freeGb), total: formatGb(d.totalGb) }) : t("storage.unavailable")}<br />{usage && t("storage.used", { used: formatGb(usage.used), percent: Math.round(used) })}</span>
                </li>
              );
            })}
          </ul>
        </MonitorBlock>
      </div>
    </div>
  );
}

function HardwareMetricWidget(props: WidgetProps & { metric: keyof typeof METRICS }) {
  const { span, metric } = props;
  const spec = METRICS[metric];
  const { t } = useI18n();
  const preview = usePreview();
  const [open, setOpen] = useState(false);
  const cardRef = useRef<HTMLDivElement | null>(null);
  // Battery has nothing more to show; every other hardware tile opens the monitor.
  const hasFlyout = metric !== "battery";
  const toggle = hasFlyout && !preview ? () => setOpen((o) => !o) : undefined;
  const label = t(spec.label);
  const history = useTelemetry();
  const last = history[history.length - 1];
  const network = metric === "network" && last ? networkStatus(last, t) : null;
  const Icon = metric === "battery" && last ? batteryIcon(last) : network ? network.icon : spec.icon;
  const values = history.map(spec.value).filter((v): v is number => v !== null);
  const max = last && spec.max ? spec.max(last) : undefined;
  const flyout = hasFlyout && (
    <Popover anchor={cardRef} open={open} onClose={() => setOpen(false)} width={400} testId="system-monitor-flyout">
      <SystemMonitorPanel history={history} open={open} />
    </Popover>
  );

  if (metric === "storage" && last) {
    const usage = storageUsage(last.diskFreeGb, last.diskTotalGb);
    const usedPct = usage?.percent ?? 0;
    return (
      <>
      <WidgetCard span={span} cardRef={cardRef} onClick={toggle} className={toggle ? "cursor-pointer" : ""} title={`${label} · ${usage ? t("storage.freeOf", { free: formatGb(usage.free), total: formatGb(usage.total) }) : t("storage.unavailable")}`}>
        <div className="flex w-full min-w-0 items-center gap-2">
          <Icon size={16} className="shrink-0" style={{ color: spec.color }} />
          <div className="min-w-0 flex-1 leading-tight">
            <div className="truncate font-semibold tabular-nums">{usage ? spec.format(last, t) : "–"}</div>
            {span !== "1x1" && <div className="truncate lb-muted" style={{ fontSize: "var(--lb-small)" }}>{!usage ? t("storage.unavailable") : usage.low ? t("storage.low") : t("storage.used", { used: formatGb(usage.used), percent: Math.round(usedPct) })}</div>}
            <div className="mt-1 h-[4px] w-full overflow-hidden rounded-full" style={{ background: "var(--lb-track)" }}>
              <div className="h-full rounded-full" style={{ width: `${usedPct}%`, background: usedPct > 90 ? "var(--lb-red)" : spec.color }} />
            </div>
          </div>
        </div>
      </WidgetCard>
      {flyout}
      </>
    );
  }

  return (
    <>
    <WidgetCard span={span} cardRef={cardRef} onClick={toggle} className={toggle ? "cursor-pointer" : ""} title={network ? `${label} · ${network.text}` : label} fit="value">
      <div className={`flex min-w-0 items-center gap-2 ${span === "1x1" ? "" : "w-full"}`}>
        <Icon size={16} className="shrink-0" style={{ color: last?.networkType === "disconnected" && network ? "var(--lb-red)" : spec.color }} />
        <div className="min-w-0 leading-tight">
          <div className="truncate font-semibold tabular-nums">
            {span === "1x1" ? <StableValue widest={spec.format(WIDEST, t)}>{last ? spec.format(last, t) : "–"}</StableValue> : last ? spec.format(last, t) : "–"}
          </div>
          {/* 1x1 capsules hug icon + value; the label stays in the tooltip. */}
          {metric !== "network" && span !== "1x1" && (
            <div className="truncate lb-muted" style={{ fontSize: "var(--lb-small)" }}>
              {label}
            </div>
          )}
        </div>
        {span !== "1x1" && (
          <div className="ms-auto shrink-0">
            <Sparkline values={values.slice(-40)} width={span === "3x1" ? 170 : 72} height={22} color={spec.color} max={max} />
          </div>
        )}
      </div>
    </WidgetCard>
    {flyout}
    </>
  );
}

export const CpuWidget = (p: WidgetProps) => <HardwareMetricWidget {...p} metric="cpu" />;
export const RamWidget = (p: WidgetProps) => <HardwareMetricWidget {...p} metric="ram" />;
export const GpuWidget = (p: WidgetProps) => <HardwareMetricWidget {...p} metric="gpu" />;
export const TempWidget = (p: WidgetProps) => <HardwareMetricWidget {...p} metric="temp" />;
export const NetworkWidget = (p: WidgetProps) => <HardwareMetricWidget {...p} metric="network" />;
export const BatteryWidget = (p: WidgetProps) => <HardwareMetricWidget {...p} metric="battery" />;
export const StorageWidget = (p: WidgetProps) => <HardwareMetricWidget {...p} metric="storage" />;

// ---------------------------------------------------------------- top apps (CPU / RAM)

const SAMPLE_TOP: TopProcesses = {
  cpu: [
    { name: "chrome", percent: 14.2, processes: 18 },
    { name: "Code", percent: 6.8, processes: 9 },
    { name: "Discord", percent: 2.1, processes: 4 },
  ],
  memory: [
    { name: "chrome", bytes: 2.4e9, processes: 18 },
    { name: "Code", bytes: 1.3e9, processes: 9 },
    { name: "Discord", bytes: 4.2e8, processes: 4 },
  ],
};

/** Top CPU and Top RAM tiles share one sample: each costs two `\Process(*)` reads half a second apart. */
let topShared: { at: number; sample: Promise<TopProcesses> } | null = null;
function loadTop(): Promise<TopProcesses> {
  const now = performance.now();
  if (!topShared || now - topShared.at > 2000) topShared = { at: now, sample: ipc.topProcesses() };
  return topShared.sample;
}

/** The flyout reads telemetry itself: a Top apps tile keeps the 1 Hz sampler running only while it is open. */
function LiveMonitorPanel({ open }: { open: boolean }) {
  const history = useTelemetry();
  // History older than a minute is from before the sampler last parked: not « the last minute ».
  const newest = history[history.length - 1]?.ts ?? 0;
  return <SystemMonitorPanel history={history.filter((s) => s.ts > newest - 60_000)} open={open} />;
}

/** « Top processeur » / « Top mémoire »: the heaviest apps inline (2 on 2x1, 3 on 3x1); click = system monitor. */
function TopAppsWidget({ span, kind }: WidgetProps & { kind: "cpu" | "ram" }) {
  const { t } = useI18n();
  const preview = usePreview();
  const [open, setOpen] = useState(false);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [live] = usePolled(loadTop, 3000, !preview);
  const top = preview ? SAMPLE_TOP : live;
  const rows =
    kind === "cpu"
      ? (top?.cpu ?? []).map((p) => ({ name: p.name, value: formatPercent(p.percent), rawValue: p.percent }))
      : (top?.memory ?? []).map((p) => ({ name: p.name, value: formatGb(p.bytes / GIB), rawValue: p.bytes }));
  const shown = rows.slice(0, span === "3x1" ? 3 : 2);
  const maxValue = Math.max(1, ...rows.map((r) => r.rawValue));
  const label = kind === "cpu" ? t("widget.top-cpu.name") : t("widget.top-ram.name");
  const Icon = kind === "cpu" ? Cpu : MemoryStick;
  const color = kind === "cpu" ? "var(--lb-accent)" : "var(--lb-purple)";
  return (
    <>
      <WidgetCard span={span} cardRef={cardRef} title={rows.map((r) => `${r.name} ${r.value}`).join(" · ") || label} onClick={preview ? undefined : () => setOpen((o) => !o)} className="cursor-pointer">
        <div className="flex w-full min-w-0 items-center gap-2">
          <Icon size={16} strokeWidth={2.2} className="shrink-0" style={{ color }} />
          {shown.length === 0 ? (
            <span className="truncate lb-muted" style={{ fontSize: "var(--lb-small)" }}>{top ? label : t("common.loading")}</span>
          ) : (
            <div className="flex min-w-0 flex-1 flex-col leading-tight">
              {shown.slice(0, 2).map((r, i) => (
                <div key={r.name} className={`flex min-w-0 items-center gap-1.5 ${i === 0 ? "font-semibold" : "lb-muted"}`} style={i === 0 ? undefined : { fontSize: "var(--lb-small)" }}>
                  <div className="min-w-0 flex-1">
                    <div className="truncate leading-tight">{r.name}</div>
                    <div className="mt-0.5 h-[2px] w-full overflow-hidden rounded-full" style={{ background: "var(--lb-track)" }}>
                      <span className="block h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, (r.rawValue / maxValue) * 100))}%`, background: color }} />
                    </div>
                  </div>
                  <span className="shrink-0 tabular-nums">{r.value}</span>
                </div>
              ))}
            </div>
          )}
          {shown[2] && (
            <div className="flex min-w-0 max-w-[40%] flex-col border-0 border-l border-solid ps-2 leading-tight lb-muted" style={{ borderColor: "rgb(255 255 255 / 0.12)", fontSize: "var(--lb-small)" }}>
              <span className="truncate">{shown[2].name}</span>
              <span className="tabular-nums">{shown[2].value}</span>
              <span className="mt-0.5 block h-[2px] w-full overflow-hidden rounded-full" style={{ background: "var(--lb-track)" }}>
                <span className="block h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, (shown[2].rawValue / maxValue) * 100))}%`, background: color }} />
              </span>
            </div>
          )}
        </div>
      </WidgetCard>
      <Popover anchor={cardRef} open={open} onClose={() => setOpen(false)} width={400} testId="system-monitor-flyout">
        <LiveMonitorPanel open={open} />
      </Popover>
    </>
  );
}

export const TopCpuWidget = (p: WidgetProps) => <TopAppsWidget {...p} kind="cpu" />;
export const TopRamWidget = (p: WidgetProps) => <TopAppsWidget {...p} kind="ram" />;

/** Click: the installed keyboards, the foreground app's one checked; a pick switches to it. Never a one-click cycle: a
 *  stray click at the end of the bar switched the input language behind the user's back. */
export function KeyboardLayoutWidget({ span }: WidgetProps) {
  const history = useTelemetry();
  const preview = usePreview();
  const { t } = useI18n();
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [layouts, setLayouts] = useState<KeyboardLayoutEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const layout = history[history.length - 1]?.keyboardLayout ?? "–";
  useEffect(() => {
    if (!open) return;
    setError(null);
    ipc.keyboardLayouts().then(setLayouts).catch((e) => setError(errorMessage(e)));
  }, [open]);
  const pick = (l: KeyboardLayoutEntry) => {
    if (l.active) return setOpen(false);
    ipc
      .setKeyboardLayout(l.hkl)
      .then(() => setOpen(false))
      .catch((e) => setError(errorMessage(e)));
  };
  return (
    <>
      <WidgetCard span={span} cardRef={cardRef} title={t("widget.keyboard.name")} onClick={() => !preview && setOpen((o) => !o)} className="cursor-pointer">
        <div className="flex w-full items-center justify-center gap-1.5">
          <Keyboard size={15} className="lb-muted" />
          <span className="font-semibold tracking-wide">{layout}</span>
        </div>
      </WidgetCard>
      <Popover anchor={cardRef} open={open} onClose={() => setOpen(false)} width={280} testId="keyboard-flyout">
        <div className="mb-1 font-semibold">{t("widget.keyboard.name")}</div>
        {error && <div className="mb-1 text-[11.5px]" style={{ color: "var(--lb-red)" }}>{error}</div>}
        {!layouts ? (
          <div className="px-1.5 py-4 text-center text-[12px] lb-muted">{t("common.loading")}</div>
        ) : (
          <div role="radiogroup" aria-label={t("widget.keyboard.name")}>
            {layouts.map((l) => (
              <button
                key={l.hkl}
                role="radio"
                aria-checked={l.active}
                data-testid="keyboard-layout"
                className="lb-row lb-focus flex w-full items-center gap-2.5 rounded-lg border-none bg-transparent px-2 py-1.5 text-start"
                style={{ color: "var(--lb-text)" }}
                onClick={() => pick(l)}
              >
                <span className="w-8 shrink-0 text-[11px] font-semibold tracking-wide" style={{ color: l.active ? "var(--lb-accent)" : "var(--lb-muted)" }}>
                  {l.code}
                </span>
                <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold">{l.name}</span>
                {l.active && <Check size={15} strokeWidth={2.6} className="shrink-0" style={{ color: "var(--lb-accent)" }} />}
              </button>
            ))}
          </div>
        )}
      </Popover>
    </>
  );
}
