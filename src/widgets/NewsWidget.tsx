import { ArrowLeft, Bike, CarFront, Cpu, ExternalLink, GraduationCap, Newspaper, SlidersHorizontal, Sparkles, Tv, X, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { WidgetCard } from "../components/ui";
import { useI18n, type TranslationKey } from "../i18n";
import { patchSettings, useLocalState, useSettings } from "../lib/hooks";
import { broadcast, ipc, subscribe } from "../lib/ipc";
import { articleText, mergeNews, NEWS_TOPICS, parseNewsXml, type Headline } from "../lib/news";
import { loadRemote } from "../lib/remoteWidgets";
import { requestGate } from "../lib/widgetRequests";
import type { WidgetProps } from "../types/lucent";

/** The tile opens its own lazy internal panel, never a remote web page. */
export function NewsWidget({ span, instance, preview }: WidgetProps) {
  const { t } = useI18n();
  const [headline, setHeadline] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => preview ? undefined : subscribe("news:headline", (value) => { if (value.instanceId === instance.instanceId) setHeadline(value.title); }), [preview, instance.instanceId]);
  return <WidgetCard span={span} title={failed ? t("news.panelFailed") : t("widget.news.name")} onClick={() => !preview && void ipc.openWindow("news", instance.instanceId).catch(() => setFailed(true))}>
    <Newspaper size={17} className="shrink-0" style={{ color: "var(--lb-accent)" }} />
    {span !== "1x1" && <span className="min-w-0 truncate font-semibold">{headline || t("widget.news.name")}</span>}
  </WidgetCard>;
}

function NewsIllustration({ item, hero = false }: { item: Headline; hero?: boolean }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [item.image]);
  const icons: Record<string, LucideIcon> = { technology: Cpu, concursos: GraduationCap, ai: Sparkles, cars: CarFront, motorcycles: Bike, streaming: Tv };
  const Icon = icons[item.topic ?? ""] ?? Newspaper;
  return <div className={`lb-news-illustration ${hero ? "is-hero" : ""}`}>
    {item.image && !failed ? <img src={item.image} alt="" loading="lazy" decoding="async" crossOrigin="anonymous" referrerPolicy="no-referrer" onError={() => setFailed(true)} /> : <>
      <svg viewBox="0 0 320 160" aria-hidden="true"><circle cx="242" cy="28" r="106" fill="currentColor" opacity=".09" /><circle cx="68" cy="160" r="82" fill="currentColor" opacity=".08" /><path d="M0 130 Q120 20 320 95 M0 150 Q140 80 320 120" stroke="currentColor" opacity=".12" fill="none" /></svg>
      <Icon size={hero ? 72 : 42} strokeWidth={1.3} aria-hidden="true" />
    </>}
  </div>;
}

export function NewsPanel() {
  const initial = new URLSearchParams(window.location.search).get("instance") ?? "news-expanded";
  const [id, setId] = useState(/^[a-zA-Z0-9_-]{1,64}$/.test(initial) ? initial : "news-expanded");
  useEffect(() => subscribe("settings:navigate", (value) => { if (/^[a-zA-Z0-9_-]{1,64}$/.test(value)) setId(value); }), []);
  return <NewsPanelContent key={id} instance={{ instanceId: id, widgetId: "news", span: "2x1" }} span="2x1" />;
}

export function NewsPanelContent({ instance, preview, embedded = false, active: visible = true }: WidgetProps & { embedded?: boolean; active?: boolean }) {
  const { t, locale } = useI18n();
  const settings = useSettings();
  const gate = useRef(requestGate());
  const readerGate = useRef(requestGate());
  const active = useRef<AbortController | null>(null);
  const [savedTopic, saveTopic] = useLocalState<unknown>(`winglass.news.topic.${instance.instanceId}`, "all");
  const topic = typeof savedTopic === "string" && ["all", "custom", ...NEWS_TOPICS.map((s) => s.id)].includes(savedTopic) ? savedTopic : "all";
  const [endpoint, setEndpoint] = useState("");
  const [busy, setBusy] = useState(false);
  const [items, setItems] = useState<Headline[]>([]);
  const [failures, setFailures] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [updated, setUpdated] = useState<Date | null>(null);
  const [selected, setSelected] = useState<Headline | null>(null);
  const [reading, setReading] = useState(false);
  const [readerFallback, setReaderFallback] = useState(false);
  const [customize, setCustomize] = useState(false);
  const [panelError, setPanelError] = useState(false);
  const topicLabel = (id: string) => t(`news.topic.${id}` as TranslationKey);
  const cancel = () => { gate.current.next(); active.current?.abort(); active.current = null; setBusy(false); };
  useEffect(() => () => { gate.current.next(); readerGate.current.next(); active.current?.abort(); active.current = null; }, []);
  const closeReader = () => { readerGate.current.next(); setSelected(null); setReading(false); setReaderFallback(false); };
  const clear = () => { cancel(); closeReader(); setItems([]); setFailures(0); setLoaded(false); setUpdated(null); };
  useEffect(() => {
    if (preview || embedded) return;
    void ipc.newsPanelLayout(Boolean(selected)).catch(() => setPanelError(true));
  }, [Boolean(selected), settings?.newsSide, preview, embedded]);
  useEffect(() => {
    if (!embedded && settings?.disabledModules?.includes("news")) void ipc.closeWindow("news");
  }, [settings?.disabledModules, embedded]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => { if (visible && event.key === "Escape") { if (selected) closeReader(); else void ipc.closeWindow(embedded ? "controls" : "news"); } };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [Boolean(selected), visible, embedded]);
  const load = async () => {
    if (preview || active.current) return;
    const controller = new AbortController();
    const id = gate.current.next();
    active.current = controller;
    closeReader();
    setBusy(true); setFailures(0); setItems([]); setLoaded(false); setUpdated(null);
    const timeout = window.setTimeout(() => controller.abort(), 9000);
    try {
      let headlines: Headline[];
      if (topic === "custom") {
        const result = await loadRemote(endpoint, controller.signal, false);
        if (!gate.current.current(id)) return;
        if (controller.signal.aborted || result instanceof Blob) throw new Error("invalid feed");
        headlines = mergeNews([result.map((item) => ({ ...item, source: topicLabel("custom"), published: null }))]);
      } else {
        const sources = NEWS_TOPICS.filter((s) => topic === "all" || s.id === topic);
        const results = await Promise.allSettled(sources.map(async (source) => {
          const xml = await ipc.newsFeed(source.id);
          if (!gate.current.current(id)) throw new Error("request cancelled");
          return parseNewsXml(xml, source.source).map((item) => ({ ...item, topic: source.id }));
        }));
        if (!gate.current.current(id)) return;
        if (controller.signal.aborted) throw new Error("request timed out");
        setFailures(results.filter((r) => r.status === "rejected").length);
        headlines = mergeNews(results.flatMap((r) => r.status === "fulfilled" ? [r.value] : []));
      }
      setItems(headlines); setLoaded(true); setUpdated(new Date());
      if (headlines[0]) void broadcast("news:headline", { instanceId: instance.instanceId, title: headlines[0].title }).catch(() => undefined);
    } catch { if (gate.current.current(id)) { setFailures(1); setLoaded(true); } }
    finally { window.clearTimeout(timeout); if (gate.current.current(id)) { active.current = null; setBusy(false); } }
  };
  const read = async (item: Headline) => {
    const id = readerGate.current.next();
    setSelected(item); setReaderFallback(false); setReading(false);
    if (!item.topic) { setReaderFallback(true); return; }
    setReading(true);
    try {
      const html = await ipc.newsArticle(item.topic, item.url);
      if (!readerGate.current.current(id)) return;
      const text = articleText(html);
      if (!text) { setReaderFallback(true); return; }
      setSelected({ ...item, body: text, bodyKind: "article", truncated: text.length === 48_000 });
    } catch { if (readerGate.current.current(id)) setReaderFallback(true); }
    finally { if (readerGate.current.current(id)) setReading(false); }
  };
  const opacity = Math.max(.74, Math.min(1, settings?.newsOpacity ?? .94));
  const fontSize = Math.max(14, Math.min(22, settings?.newsFontSize ?? 16));
  const change = (value: Parameters<typeof patchSettings>[0]) => void patchSettings(value).catch(() => setPanelError(true));
  return <main className={`lb-news-panel ${selected ? "has-reader" : ""} ${settings?.newsSide === "left" ? "opens-left" : ""}`} style={{ ["--news-opacity" as string]: `${opacity * 100}%`, ["--news-reader-font" as string]: `${fontSize}px` }}>
    {selected && <article className="lb-news-reader lb-news-surface" data-testid="news-reader">
      <header className="lb-news-reader-toolbar"><button className="lb-icon-btn lb-focus p-2" onClick={closeReader} aria-label={t("news.backToHeadlines")}><ArrowLeft size={18} /></button><span className="min-w-0 flex-1 truncate text-[12px] lb-muted">{selected.source}</span><button className="lb-icon-btn lb-focus gap-1 px-2 py-1" onClick={() => void ipc.openTarget(selected.url).catch(() => setPanelError(true))}><ExternalLink size={14} />{t("news.publisher")}</button></header>
      <div className="lb-news-reader-scroll">
        <NewsIllustration item={selected} hero />
        <div className="lb-news-reader-copy">
          <p className="mb-3 text-[11px] lb-muted">{selected.source}{selected.published ? ` · ${new Date(selected.published).toLocaleString(locale)}` : ""}</p>
          <h1>{selected.title}</h1>
          <p className="my-4 text-[11px] lb-muted" role="status">{reading ? t("news.reading") : readerFallback || selected.bodyKind === "summary" ? t("news.readerSummary") : t("news.readerContent")}</p>
          <div className="lb-news-reader-text">{selected.body || t("news.readerUnavailable")}</div>
          {selected.truncated && <p className="mt-4 text-[11px] lb-muted">{t("news.readerTruncated")}</p>}
        </div>
      </div>
    </article>}
    <section className="lb-news-list lb-news-surface" data-testid="news-panel">
      <header className="lb-news-heading"><div><span className="lb-news-eyebrow">LUCENT</span><h1>{t("widget.news.name")}</h1></div><div className="flex gap-1"><button className="lb-icon-btn lb-focus p-2" aria-label={t("news.customize")} aria-expanded={customize} onClick={() => setCustomize((v) => !v)}><SlidersHorizontal size={17} /></button>{!embedded && <button className="lb-icon-btn lb-focus p-2" onClick={() => { cancel(); readerGate.current.next(); void ipc.closeWindow("news"); }} aria-label={t("common.close")}><X size={19} /></button>}</div></header>
      {customize && <div className="lb-news-customize">
        <label>{t("news.transparency")}<input type="range" min="74" max="100" value={Math.round(opacity * 100)} onChange={(e) => change((s) => ({ ...s, newsOpacity: Number(e.target.value) / 100 }))} /></label>
        <label>{t("news.textSize")}<input type="range" min="14" max="22" value={fontSize} onChange={(e) => change((s) => ({ ...s, newsFontSize: Number(e.target.value) }))} /></label>
        <label>{t("news.panelSide")}<select value={settings?.newsSide === "left" ? "left" : "right"} onChange={(e) => change((s) => ({ ...s, newsSide: e.target.value }))}><option value="left">{t("menu.left")}</option><option value="right">{t("menu.right")}</option></select></label>
      </div>}
      <div className="lb-news-controls"><select aria-label={t("news.topicLabel")} value={topic} className="lb-focus" onChange={(e) => { clear(); saveTopic(e.target.value); }}>{["all", ...NEWS_TOPICS.map((s) => s.id), "custom"].map((id) => <option key={id} value={id}>{topicLabel(id)}</option>)}</select><button type="button" disabled={busy || (topic === "custom" && !endpoint.trim())} className="lb-icon-btn lb-focus px-3" onClick={() => void load()}>{busy ? t("common.loading") : t("widget.refresh")}</button></div>
      {topic === "custom" && <input type="url" value={endpoint} aria-label={t("remote.endpoint")} placeholder="https://…" autoComplete="off" spellCheck={false} maxLength={2048} className="lb-focus mx-4 mb-2 rounded px-2 py-1 text-[12px]" style={{ background: "var(--lb-track)" }} onChange={(e) => { clear(); setEndpoint(e.target.value); }} />}
      <div className="px-5 pb-2 text-[10px] lb-faint" aria-live="polite">{failures > 0 ? t(items.length ? "news.partial" : "news.failed", { count: failures }) : updated ? t("remote.updated", { time: updated.toLocaleTimeString(locale) }) : t("news.manualHint")}{panelError && <p role="alert">{t("news.panelFailed")}</p>}</div>
      <ul className="lb-news-headlines">{items.map((item) => <li key={item.url}><button className="lb-focus lb-news-story" data-testid="news-story" aria-pressed={selected?.url === item.url} onClick={() => void read(item)}><NewsIllustration item={item} /><span className="lb-news-story-copy"><span className="lb-news-source">{item.source}{item.published ? ` · ${new Date(item.published).toLocaleDateString(locale)}` : ""}</span><strong>{item.title}</strong></span></button></li>)}{loaded && !failures && !items.length && <li className="p-4 lb-muted">{t("remote.empty")}</li>}</ul>
      {(topic === "all" || topic === "concursos") && <p className="px-5 py-3 text-[10px] lb-faint">{t("news.editalHint")}</p>}
    </section>
  </main>;
}
