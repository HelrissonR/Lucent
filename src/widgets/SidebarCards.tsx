import { CalendarDays, CloudSun, LayoutGrid, Music, Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { useState } from "react";
import { useI18n } from "../i18n";
import { useMedia, useNow, useProvider, useSettings } from "../lib/hooks";
import { errorMessage, ipc } from "../lib/ipc";
import type { CalendarData, WeatherData } from "../types/lucent";

export function SidebarPlayer() {
  const media = useMedia();
  const { t, lang } = useI18n();
  const [error, setError] = useState("");
  const playing = media.status === "Playing";
  const pt = lang === "pt";
  const run = (action: "previous" | "toggle" | "next") => {
    setError("");
    void ipc.mediaCommand(action).catch(e => setError(errorMessage(e)));
  };
  return <section className="lc-player lc-card" aria-label={t("widget.media.name")}>
    <div className="lc-art">{media.thumbnail && media.available ? <img src={media.thumbnail} alt="" /> : <Music size={28}/>}</div>
    <div className="min-w-0 flex-1">
      <strong className="block truncate">{media.available ? media.title || media.sourceApp : t("media.notPlaying")}</strong>
      <div className="lb-muted truncate text-xs">{media.available ? media.artist : t("media.hint")}</div>
      <div className="mt-2 flex items-center gap-4">
        <button disabled={!media.available || !media.canPrevious} aria-label={pt ? "Anterior" : "Previous"} onClick={()=>run("previous")}><SkipBack size={17}/></button>
        <button disabled={!media.available} aria-label={playing ? (pt ? "Pausar" : "Pause") : (pt ? "Reproduzir" : "Play")} onClick={()=>run("toggle")}>{playing ? <Pause size={17}/> : <Play size={17}/>}</button>
        <button disabled={!media.available || !media.canNext} aria-label={pt ? "Próxima" : "Next"} onClick={()=>run("next")}><SkipForward size={17}/></button>
      </div>
      {error && <p role="alert" className="text-xs break-words">{error}</p>}
    </div>
  </section>;
}

export function SidebarWidgets() {
  const {t, locale} = useI18n();
  const settings = useSettings();
  const now = useNow(60_000);
  const date = new Date(now);
  const weather = useProvider<WeatherData>("weather").data;
  const events = (useProvider<CalendarData>("calendar").data?.events ?? [])
    .filter(e=> Date.parse(e.end)>now).sort((a,b)=>Date.parse(a.start)-Date.parse(b.start)).slice(0,5);
  const enabled = (id:string) => !settings?.disabledModules.includes(id);
  return <div className="lc-stack">
    <section className="lc-card">
      <strong className="text-3xl tabular-nums">{date.toLocaleTimeString(locale,{hour:"2-digit",minute:"2-digit"})}</strong>
      <p>{date.toLocaleDateString(locale,{dateStyle:"full"})}</p>
    </section>
    {enabled("weather") && <section className="lc-card">
      <h3><CloudSun size={18}/>{t("widget.weather.name")}</h3>
      {weather ? <>
        <div className="mt-3 flex justify-between"><strong>{weather.city}</strong><span>{weather.current ?? "–"}°{weather.unit}</span></div>
        <div className="mt-3 flex justify-between">{weather.daily?.slice(0,5).map(d=><div key={d.date} className="text-center text-xs">
          <div className="lb-muted">{new Date(d.date+"T12:00:00").toLocaleDateString(locale,{weekday:"short"})}</div>
          {d.high ?? "–"}° / {d.low ?? "–"}°
        </div>)}</div>
      </> : <button className="lb-row mt-2" onClick={()=>void ipc.openWindow("settings","widgets")}>{t("weather.searchCity")}</button>}
    </section>}
    {enabled("calendar") && <section className="lc-card">
      <h3><CalendarDays size={18}/>{t("calendar.upcoming")}</h3>
      {events.length ? events.map(e=><div key={e.uid+e.start} className="mt-3">
        <div className="lb-muted text-xs">{new Date(e.start).toLocaleDateString(locale,{day:"numeric",month:"short"})} · {e.allDay ? t("calendar.allDay") : new Date(e.start).toLocaleTimeString(locale,{hour:"2-digit",minute:"2-digit"})}</div>
        <p className="truncate">{e.title}</p></div>) : <p className="mt-3 lb-muted">{t("calendar.nothing")}</p>}
    </section>}
    <button className="lc-card flex items-center justify-center gap-2" onClick={()=>void ipc.openWindow("picker")}><LayoutGrid size={17}/>{t("dock.addWidgets")}</button>
  </div>;
}
