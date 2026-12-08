import { Camera, Newspaper } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Popover, WidgetCard } from "../components/ui";
import { useI18n } from "../i18n";
import { ipc } from "../lib/ipc";
import { loadRemote, type NewsItem } from "../lib/remoteWidgets";
import type { WidgetProps } from "../types/lucent";

/** Opt-in, manual requests only. Endpoints and images never enter persisted configuration. */
function RemoteWidget({ span, preview, camera }: WidgetProps & { camera: boolean }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [endpoint, setEndpoint] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [items, setItems] = useState<NewsItem[]>([]);
  const [snapshot, setSnapshot] = useState<string | null>(null);
  const [updated, setUpdated] = useState<string | null>(null);
  const anchor = useRef<HTMLDivElement | null>(null);
  const active = useRef<AbortController | null>(null);
  const imageUrl = useRef<string | null>(null);
  const Icon = camera ? Camera : Newspaper;
  const title = t(camera ? "widget.ip-camera.name" : "widget.news.name");
  const discardImage = () => {
    if (imageUrl.current) URL.revokeObjectURL(imageUrl.current);
    imageUrl.current = null;
  };
  useEffect(() => () => { active.current?.abort(); active.current = null; discardImage(); }, []);
  const close = () => { active.current?.abort(); active.current = null; setBusy(false); setOpen(false); };
  const load = async () => {
    if (preview || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setFailed(false);
    setLoaded(false);
    setItems([]);
    discardImage();
    setSnapshot(null);
    setUpdated(null);
    const timeout = window.setTimeout(() => controller.abort(), 8000);
    try {
      const result = await loadRemote(endpoint, controller.signal, camera);
      if (active.current !== controller) return;
      if (controller.signal.aborted) throw new Error("request timed out");
      if (result instanceof Blob) {
        imageUrl.current = URL.createObjectURL(result);
        setSnapshot(imageUrl.current);
      } else setItems(result);
      setLoaded(true);
      setUpdated(new Date().toLocaleTimeString());
    } catch {
      if (active.current === controller) setFailed(true);
    } finally {
      window.clearTimeout(timeout);
      if (active.current === controller) { active.current = null; setBusy(false); }
    }
  };
  return <>
    <WidgetCard span={span} cardRef={anchor} title={title} onClick={() => !preview && (open ? close() : setOpen(true))}>
      <Icon size={17} className="shrink-0" style={{ color: "var(--lb-accent)" }} />
      {span !== "1x1" && <span className="min-w-0 truncate font-semibold">{items[0]?.title ?? title}</span>}
    </WidgetCard>
    <Popover anchor={anchor} open={open} onClose={close} width={340} testId={camera ? "ip-camera-flyout" : "news-flyout"}>
      <div className="mb-2 font-semibold">{title}</div>
      <p className="mb-2 text-[11px] lb-muted">{t(camera ? "remote.cameraHint" : "remote.newsHint")}</p>
      <form className="mb-2 flex gap-2" onSubmit={(event) => { event.preventDefault(); void load(); }}>
        <input type="url" aria-label={t("remote.endpoint")} placeholder="https://…" value={endpoint} disabled={busy} maxLength={2048} autoComplete="off" spellCheck={false}
          className="min-w-0 flex-1 rounded px-2 py-1 text-[12px] lb-focus" style={{ background: "var(--lb-track)" }}
          onChange={(event) => { setEndpoint(event.target.value); setFailed(false); setLoaded(false); setItems([]); discardImage(); setSnapshot(null); setUpdated(null); }} />
        <button type="submit" disabled={busy || !endpoint.trim()} className="lb-icon-btn lb-focus px-2 text-[12px]">{busy ? t("common.loading") : t("widget.refresh")}</button>
      </form>
      {failed && <p role="alert" className="text-[11px]" style={{ color: "var(--lb-red)" }}>{t("remote.failed")}</p>}
      {updated && <p className="mb-2 text-[10px] lb-faint">{t("remote.updated", { time: updated })}</p>}
      {camera && snapshot && <img src={snapshot} alt={title} className="max-h-48 w-full rounded object-contain" onError={() => { discardImage(); setSnapshot(null); setUpdated(null); setFailed(true); }} />}
      {!camera && <ul className="max-h-64 overflow-auto">
        {items.map((item, i) => <li key={`${item.url}-${i}`}><button className="lb-icon-btn lb-focus w-full px-2 py-2 text-start text-[12px]" onClick={() => void ipc.openTarget(item.url).catch(() => setFailed(true))}>{item.title}</button></li>)}
      </ul>}
      {!camera && loaded && items.length === 0 && <p className="text-[11px] lb-muted">{t("remote.empty")}</p>}
    </Popover>
  </>;
}

export const NewsWidget = (props: WidgetProps) => <RemoteWidget {...props} camera={false} />;
export const IpCameraWidget = (props: WidgetProps) => <RemoteWidget {...props} camera />;
