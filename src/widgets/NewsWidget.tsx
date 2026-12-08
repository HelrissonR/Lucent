import { Newspaper } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Popover, WidgetCard } from "../components/ui";
import { useI18n, type TranslationKey } from "../i18n";
import { useLocalState } from "../lib/hooks";
import { ipc } from "../lib/ipc";
import { mergeNews, NEWS_TOPICS, parseNewsXml, type Headline } from "../lib/news";
import { loadRemote } from "../lib/remoteWidgets";
import { requestGate } from "../lib/widgetRequests";
import type { WidgetProps } from "../types/lucent";

export function NewsWidget({ span, instance, preview }: WidgetProps) {
  const { t, locale } = useI18n();
  const anchor = useRef<HTMLDivElement | null>(null);
  const gate = useRef(requestGate());
  const active = useRef<AbortController | null>(null);
  const [savedTopic, saveTopic] = useLocalState<unknown>(`winglass.news.topic.${instance.instanceId}`, "all");
  const topic = typeof savedTopic === "string" && ["all", "custom", ...NEWS_TOPICS.map((s) => s.id)].includes(savedTopic) ? savedTopic : "all";
  const [endpoint, setEndpoint] = useState("");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [items, setItems] = useState<Headline[]>([]);
  const [failures, setFailures] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [updated, setUpdated] = useState<Date | null>(null);
  const topicLabel = (id: string) => t(`news.topic.${id}` as TranslationKey);
  const cancel = () => { gate.current.next(); active.current?.abort(); active.current = null; setBusy(false); };
  useEffect(() => () => { gate.current.next(); active.current?.abort(); active.current = null; }, []);
  const clear = () => { cancel(); setItems([]); setFailures(0); setLoaded(false); setUpdated(null); };
  const close = () => { cancel(); setOpen(false); };
  const load = async () => {
    if (preview || active.current) return;
    const controller = new AbortController();
    const id = gate.current.next();
    active.current = controller;
    setBusy(true);
    setFailures(0);
    setItems([]);
    setLoaded(false);
    setUpdated(null);
    const timeout = window.setTimeout(() => controller.abort(), 9000);
    try {
      if (topic === "custom") {
        const result = await loadRemote(endpoint, controller.signal, false);
        if (!gate.current.current(id)) return;
        if (controller.signal.aborted) throw new Error("request timed out");
        if (result instanceof Blob) throw new Error("invalid feed");
        setItems(mergeNews([result.map((item) => ({ ...item, source: topicLabel("custom"), published: null }))]));
      } else {
        const sources = NEWS_TOPICS.filter((s) => topic === "all" || s.id === topic);
        const results = await Promise.allSettled(sources.map(async (source) => {
          const xml = await ipc.newsFeed(source.id);
          if (!gate.current.current(id)) throw new Error("request cancelled");
          return parseNewsXml(xml, source.source);
        }));
        if (!gate.current.current(id)) return;
        if (controller.signal.aborted) throw new Error("request timed out");
        setFailures(results.filter((r) => r.status === "rejected").length);
        setItems(mergeNews(results.flatMap((r) => r.status === "fulfilled" ? [r.value] : [])));
      }
      setLoaded(true);
      setUpdated(new Date());
    } catch {
      if (gate.current.current(id)) { setFailures(1); setLoaded(true); }
    } finally {
      window.clearTimeout(timeout);
      if (gate.current.current(id)) { active.current = null; setBusy(false); }
    }
  };
  return <>
    <WidgetCard span={span} cardRef={anchor} title={t("widget.news.name")} onClick={() => !preview && (open ? close() : setOpen(true))}>
      <Newspaper size={17} className="shrink-0" style={{ color: "var(--lb-accent)" }} />
      {span !== "1x1" && <span className="min-w-0 truncate font-semibold">{items[0]?.title ?? t("widget.news.name")}</span>}
    </WidgetCard>
    <Popover anchor={anchor} open={open} onClose={close} width={360} testId="news-flyout">
      <div className="mb-2 font-semibold">{t("widget.news.name")}</div>
      <div className="mb-2 flex gap-2">
        <select aria-label={t("news.topicLabel")} value={topic} className="lb-focus min-w-0 flex-1 rounded px-2 py-1 text-[12px]" style={{ background: "var(--lb-track)", color: "var(--lb-text)" }} onChange={(event) => { clear(); saveTopic(event.target.value); }}>
          {["all", ...NEWS_TOPICS.map((s) => s.id), "custom"].map((id) => <option key={id} value={id}>{topicLabel(id)}</option>)}
        </select>
        <button type="button" disabled={busy || (topic === "custom" && !endpoint.trim())} className="lb-icon-btn lb-focus px-2 text-[12px]" onClick={() => void load()}>{busy ? t("common.loading") : t("widget.refresh")}</button>
      </div>
      {topic === "custom" ? <>
        <p className="mb-2 text-[11px] lb-muted">{t("remote.newsHint")}</p>
        <input type="url" value={endpoint} aria-label={t("remote.endpoint")} placeholder="https://…" autoComplete="off" spellCheck={false} maxLength={2048} className="lb-focus mb-2 w-full rounded px-2 py-1 text-[12px]" style={{ background: "var(--lb-track)" }} onChange={(event) => { clear(); setEndpoint(event.target.value); }} />
      </> : <p className="mb-2 text-[11px] lb-muted">{t("news.manualHint")}</p>}
      <div aria-live="polite">
        {failures > 0 && <p className="mb-2 text-[11px]" style={{ color: "var(--lb-red)" }}>{t(items.length ? "news.partial" : "news.failed", { count: failures })}</p>}
        {updated && <p className="mb-2 text-[10px] lb-faint">{t("remote.updated", { time: updated.toLocaleTimeString(locale) })}</p>}
        {loaded && !failures && items.length === 0 && <p className="text-[11px] lb-muted">{t("remote.empty")}</p>}
      </div>
      <ul className="max-h-72 overflow-auto">
        {items.map((item) => <li key={item.url} className="mb-1">
          <button className="lb-icon-btn lb-focus w-full flex-col items-start gap-1 px-2 py-2 text-start text-[12px]" onClick={() => void ipc.openTarget(item.url).catch(() => setFailures(1))}>
            <span>{item.title}</span>
            <span className="text-[10px] lb-faint">{item.source}{item.published ? ` · ${new Date(item.published).toLocaleDateString(locale)}` : ""}</span>
          </button>
        </li>)}
      </ul>
      {(topic === "all" || topic === "concursos") && <p className="mt-2 text-[10px] lb-faint">{t("news.editalHint")}</p>}
    </Popover>
  </>;
}
