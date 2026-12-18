// Window router: ?window=dock | toast | picker | settings | setup
// `dock` lives for the whole session; `toast` (first toast .. last fade), `picker`, `settings` and `setup` are created on demand
// by the backend and destroyed when closed (see window_manager::open_modal).

import { lazy, Suspense, useEffect } from "react";
import { AutomationEngine } from "./engine/AutomationEngine";
import { startHub } from "./engine/DataHub";
import { applyTheme } from "./engine/ThemeEngine";
import { I18nProvider, normalizeLang } from "./i18n";
import { isMiniPlayerDetached, MiniPlayer } from "./widgets/MediaController";
import { useSettings } from "./lib/hooks";
import { useControlPrefs, useDayTheme } from "./lib/controlPrefs";
import { broadcast, ipc, isExtraDock, subscribe } from "./lib/ipc";
import { installTooltips } from "./lib/tooltips";
import { installActivityTrail, installErrorReporter } from "./lib/reportErrors";

// One chunk per window: each WebView2 renderer parses and keeps only the code it shows (the toast
// window no longer carries Settings, the widget registry or the motion studio).
const Board = lazy(() => import("./widgets/DesktopBoard"));
const Controls = lazy(() => import("./widgets/SystemWidgets").then(m => ({ default: m.ControlSidebar })));
const NewsPanel = lazy(() => import("./widgets/NewsWidget").then((m) => ({ default: m.NewsPanel })));
const DockContainer = lazy(() => import("./components/DockContainer").then((m) => ({ default: m.DockContainer })));
const MotionVideoStudio = lazy(() => import("./components/MotionVideoStudio").then((m) => ({ default: m.MotionVideoStudio })));
const SettingsModal = lazy(() => import("./components/SettingsModal").then((m) => ({ default: m.SettingsModal })));
const SetupWizard = lazy(() => import("./components/SetupWizard").then((m) => ({ default: m.SetupWizard })));
const ToastOverlay = lazy(() => import("./components/ToastOverlay").then((m) => ({ default: m.ToastOverlay })));
const WidgetPickerModal = lazy(() => import("./components/WidgetPickerModal").then((m) => ({ default: m.WidgetPickerModal })));

export type WindowKind = "dock" | "toast" | "picker" | "settings" | "setup" | "mini-player" | "motion" | "news" | "controls" | "board";

export function currentWindow(): WindowKind {
  const w = new URLSearchParams(window.location.search).get("window");
  if (w?.startsWith("board-")) return "board";
  if (w?.startsWith("motio")) return "motion";
  if (w === "toast" || w === "picker" || w === "settings" || w === "setup" || w === "mini-player" || w === "motion" || w === "board" || w === "news" || w === "controls") return w;
  const isTauri = typeof window !== "undefined" && ("__TAURI_INTERNALS__" in window || "__TAURI__" in window);
  if (!isTauri && w !== "dock") return "motion";
  return "dock";
}

function useThemeSync(): void {
  const prefs = useControlPrefs();
  const dayTheme = useDayTheme(prefs.night);
  const settings = useSettings();
  useEffect(() => {
    if (settings) {
      const accent = prefs.accent ? "AccentColor" : prefs.wallpaper && prefs.tint ? prefs.tint :
        settings.accent === "#0A84FF" ? "#41dcf7" : settings.accent;
      applyTheme(dayTheme ?? settings.theme, settings.size, accent);
    }
    // « Mode économie »: CSS holds looping decorations still (index.css `html[data-eco]`).
    if (settings) document.documentElement.dataset.eco = String(settings.ecoMode);
  }, [settings, dayTheme, prefs.accent, prefs.wallpaper, prefs.tint]);
}

function DockWindow() {
  const settings = useSettings();
  useEffect(() => {
    if (!settings?.autoUpdate || isExtraDock) return;
    const timer = window.setTimeout(() => void ipc.checkForUpdate().catch(() => undefined), 90_000);
    return () => window.clearTimeout(timer);
  }, [settings?.autoUpdate]);
  // First launch: the Setup Wizard opens once settings say it was never finished.
  const needsSetup = settings?.hasCompletedSetup === false;
  // « CSS personnalisé » (#15): the user's own rules, after every built-in style so they win at equal specificity.
  const customCss = settings?.customCss ?? "";
  useEffect(() => {
    let style = document.getElementById("lucent-custom-css");
    if (!customCss) return void style?.remove();
    if (!style) {
      style = document.createElement("style");
      style.id = "lucent-custom-css";
      document.head.appendChild(style);
    }
    style.textContent = customCss;
  }, [customCss]);
  useEffect(() => {
    if (needsSetup) void ipc.openWindow("setup").catch(() => undefined);
  }, [needsSetup]);
  // The music player was left detached last session: bring its floating window back.
  useEffect(() => {
    if (isMiniPlayerDetached()) void ipc.openWindow("mini-player").catch(() => undefined);
  }, []);
  useEffect(() => {
    const stopEngine = AutomationEngine.start();
    const offTest = subscribe("automation:test", ({ rule }) => {
      const result = AutomationEngine.test(rule);
      void broadcast("automation:test-result", { rule, ...result });
    });
    const offReset = subscribe("automation:reset", () => AutomationEngine.resetHistory());
    return () => {
      offTest();
      offReset();
      stopEngine();
    };
  }, []);
  return <DockContainer />;
}

function PlainWindow(props: { children: React.ReactNode }) {
  useEffect(() => startHub(), []);
  return <>{props.children}</>;
}

function WindowContent({ kind }: { kind: WindowKind }) {
  switch (kind) {
    case "toast":
      return (
        <PlainWindow>
          <ToastOverlay />
        </PlainWindow>
      );
    case "picker":
      return (
        <PlainWindow>
          <WidgetPickerModal />
        </PlainWindow>
      );
    case "settings":
      return (
        <PlainWindow>
          <SettingsModal />
        </PlainWindow>
      );
    case "setup":
      return (
        <PlainWindow>
          <SetupWizard />
        </PlainWindow>
      );
    case "mini-player":
      return (
        <PlainWindow>
          <MiniPlayer />
        </PlainWindow>
      );
    case "board": return <PlainWindow><Board /></PlainWindow>;
    case "controls": return <PlainWindow><Controls /></PlainWindow>;
    case "news":
      return <PlainWindow><NewsPanel /></PlainWindow>;
    case "motion":
      return <MotionVideoStudio />;
    default:
      return <DockWindow />;
  }
}

export default function App() {
  useThemeSync();
  const settings = useSettings();
  const kind = currentWindow();
  // Begin settings IPC while React is still loading the dock chunk.
  useEffect(() => kind === "dock" ? startHub({ calendarTicks: true }) : undefined, [kind]);
  useEffect(() => {
    document.documentElement.dataset.window = kind;
    // DockContainer reports its own readiness after loading settings and layout.
    if (kind === "toast") void ipc.overlayReady().catch(() => {});
    // Native context menu would look foreign in every lucent window.
    const block = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest("input, textarea")) e.preventDefault();
    };
    window.addEventListener("contextmenu", block);
    // Overlays: Lucent's own hover label instead of WebView2's tooltip window (#32).
    const stopTips = kind === "dock" || kind === "toast" ? installTooltips() : undefined;
    const stopErrors = installErrorReporter();
    const stopTrail = kind === "dock" ? installActivityTrail() : undefined;
    return () => {
      window.removeEventListener("contextmenu", block);
      stopTips?.();
      stopErrors();
      stopTrail?.();
    };
  }, [kind]);

  // French until settings arrive (it is the first-launch default); switches live afterwards.
  return (
    <I18nProvider lang={normalizeLang(settings?.language)}>
      <Suspense fallback={null}>
        <WindowContent kind={kind} />
      </Suspense>
    </I18nProvider>
  );
}
