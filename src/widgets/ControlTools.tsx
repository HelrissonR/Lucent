import { useEffect, useState } from "react";
import { ArrowUp, ArrowDown, Bell, Trash2 } from "lucide-react";
import { useI18n } from "../i18n";
import { ipc, subscribe, errorMessage } from "../lib/ipc";
import { useSettings, patchSettings } from "../lib/hooks";
import { suggestFolders } from "../lib/smartFolders";
import { defaults, normalizePrefs, savePrefs, useControlPrefs, type Section } from "../lib/controlPrefs";
import type { Settings } from "../types/lucent";

let pending: Promise<string> | undefined;
export function sampleAccent() {
  if (!pending) pending = readAccent().finally(() => { pending = undefined; });
  return pending;
}
async function readAccent() {
      const data = await ipc.wallpaperSample();
      const image = await createImageBitmap(new Blob([data]), {resizeWidth:32,resizeHeight:32});
      const ctx = new OffscreenCanvas(32,32).getContext("2d")!;
      ctx.drawImage(image,0,0); image.close();
      const pixels = ctx.getImageData(0,0,32,32).data;
      const sums = [0,0,0];
      let total = 0;
      for (let i=0; i<pixels.length; i+=4) {
        const rgb = [pixels[i],pixels[i+1],pixels[i+2]];
        const weight = 1 + Math.max(...rgb) - Math.min(...rgb);
        rgb.forEach((v,j) => sums[j]+=v*weight);
        total += weight;
      }
      const accent = "#"+sums.map(v => Math.max(40,Math.min(218,Math.round(v/total))).toString(16).padStart(2,"0")).join("");
      return accent;
}

export function Alerts() {
  const { lang, locale } = useI18n();
  const pt = lang === "pt";
  const [items, setItems] = useState<{ title: string; time: number }[]>([]);
  useEffect(() => {
    let latest = 0;
    const read = () => {
      const request = ++latest;
      void ipc.recentAlerts(false).then(list => { if (request === latest) setItems(list); });
    };
    const off = subscribe("alerts:changed", read);
    read();
    return () => { latest++; off(); };
  }, []);
  if (!items.length) return null;
  return <section>
    <div className="flex items-center gap-2"><Bell size={15} /><strong className="flex-1">{pt ? "Notificações do Lucent" : "Lucent notifications"}</strong>
      {!!items.length && <button className="lb-icon-btn h-7 w-7" aria-label={pt ? "Limpar" : "Clear"} onClick={() => void ipc.recentAlerts(true).then(setItems)}><Trash2 size={14} /></button>}
    </div>
    <ol className="lb-thin-scroll max-h-44 overflow-y-auto">{items.map((item, i) => <li key={i} className="mt-2 flex gap-2 text-xs">
      <time className="lb-muted">{new Date(item.time).toLocaleTimeString(locale, {hour:"2-digit",minute:"2-digit"})}</time>
      <span className="min-w-0 break-words">{item.title}</span>
    </li>)}</ol>
  </section>;
}

export function ControlTools() {
  const { lang, t } = useI18n();
  const pt = lang === "pt";
  const prefs = useControlPrefs();
  const settings = useSettings();
  const [drag, setDrag] = useState<Section>();
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  if (!settings) return null;
  const labels = { radios: "Wi-Fi · Bluetooth", tray: t("tray.showHidden"), audio: t("volume.title"), light: t("widget.brightness.name"), status: t("metric.network")+" · "+t("metric.battery"), monitor: t("monitor.title"), alerts: pt ? "Notificações" : "Notifications" };
  function move(from: Section, to: number) {
    const order = prefs.order.filter(id => id !== from);
    order.splice(to, 0, from);
    savePrefs({ order });
  }
  const profiles: [string, Partial<Settings>][] = [
    [pt ? "Trabalho" : "Work", { ecoMode: false, doNotDisturb: false, autoHideDock: false, size: "medium" }],
    [pt ? "Jogos" : "Gaming", { ecoMode: true, doNotDisturb: true, autoHideDock: true, size: "compact" }],
    [pt ? "Estudo" : "Study", { ecoMode: true, doNotDisturb: true, autoHideDock: false, size: "compact" }],
  ];
  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    try { await action(); setStatus(pt ? "Concluído" : "Done"); }
    catch (e) { setStatus(errorMessage(e)); }
    finally { setBusy(false); }
  }
  return <div className="lb-tools flex flex-col gap-3">
    <h3>{pt ? "Perfis de uso" : "Profiles"}</h3>
    <div className="flex gap-2">{profiles.map(([name, values]) => <button key={name} className="flex-1" disabled={busy}
      aria-pressed={Object.entries(values).every(([k,v]) => settings[k as keyof Settings] === v)}
      onClick={() => void run(() => patchSettings(s => ({ ...s, smartHide: false, ...values })))}>{name}</button>)}</div>
    <p className="lb-muted text-xs">{pt ? "Os perfis ajustam economia, foco, tamanho e ocultação automática." : "Profiles adjust power saving, focus, size and auto-hide."}</p>
    <h3>{pt ? "Ordem dos controles" : "Control order"}</h3>
    <div>{prefs.order.map((key, i) => <div key={key} draggable onDragStart={e => { setDrag(key); e.dataTransfer.setData("text/plain",key); }}
      onDragOver={e => e.preventDefault()} onDragEnd={() => setDrag(undefined)}
      onDrop={e => { e.preventDefault(); if (drag) move(drag, i); setDrag(undefined); }}
      className="mb-1 flex cursor-grab items-center gap-2">
      <span className="flex-1 truncate">{labels[key]}</span>
      <button disabled={!i} aria-label={labels[key]+" ↑"} onClick={() => move(key,i-1)}><ArrowUp size={13} /></button>
      <button disabled={i===prefs.order.length-1} aria-label={labels[key]+" ↓"} onClick={() => move(key,i+1)}><ArrowDown size={13} /></button>
    </div>)}</div>
    <h3>{pt ? "Aparência e atividade" : "Appearance and activity"}</h3>
    <label>{pt ? "Distância entre docks" : "Dock gap"} · {prefs.gap}px
      <input className="w-full" type="range" min={4} max={40} value={prefs.gap} onChange={e=>savePrefs({gap:+e.target.value})} /></label>
    <label>{pt ? "Opacidade da Central" : "Panel opacity"} · {prefs.opacity}%
      <input className="w-full" type="range" min={72} max={100} value={prefs.opacity} onChange={e=>savePrefs({opacity:+e.target.value})} /></label>
    {([
      ["hideOpenPins", pt ? "Ocultar favoritos já abertos" : "Hide open favorites"],
      ["softShadow", pt ? "Sombras dos docks" : "Dock shadows"],
      ["night", pt ? "Tema claro das 7h às 19h e escuro à noite" : "Light from 7am to 7pm, dark at night"],
      ["wallpaper", pt ? "Atualizar cor pelo papel de parede ao abrir a Central" : "Match wallpaper when opening the panel"],
      ["accent", pt ? "Usar cor de destaque do Windows" : "Use Windows accent color"],
      ["island", pt ? "Ilha de atividade" : "Activity island"],
      ["devices", pt ? "Bluetooth, câmera, microfone e downloads (consulta periódica)" : "Bluetooth, camera, microphone and downloads (periodic checks)"],
    ] as const).map(([key,label]) => <label key={key} className="flex items-center gap-2">
      <input type="checkbox" checked={prefs[key]} onChange={e=>savePrefs({[key]: e.target.checked, ...(key === "accent" ? {wallpaper:false} : key === "wallpaper" ? {accent:false} : {})})}/>{label}
    </label>)}
    <label className="flex items-center gap-2"><input type="checkbox" checked={!!settings.smartHide && settings.autoHideDock}
      onChange={e => { const on = e.target.checked; void run(() => patchSettings(s => ({ ...s, autoHideDock: on, smartHide: on }))); }} />
      {pt ? "Ocultar só com janela maximizada" : "Auto-hide only for maximized windows"}</label>
    <label className="flex items-center gap-2"><input type="checkbox" checked={!!settings.autoUpdate}
      onChange={e => { const on = e.target.checked; void run(() => patchSettings(s => ({ ...s, autoUpdate: on }))); }} />
      {pt ? "Instalar versões assinadas do HelrissonR automaticamente ao iniciar" : "Install signed HelrissonR releases automatically at startup"}</label>
    <button disabled={busy} onClick={() => void run(async () => {
      const accent = await sampleAccent();
      await patchSettings(s=>({...s,accent}));
      savePrefs({accent:false, wallpaper:false});
    })}>{pt ? "Extrair cor do papel de parede" : "Sample wallpaper color"}</button>
    <button disabled={busy || settings.disabledModules.includes("collection")} onClick={() => void run(async () => {
      const layout = await ipc.getLayout();
      if (!layout) throw new Error("Layout unavailable");
      const result = suggestFolders(await ipc.listApps(),settings,layout,pt);
      if (!result.names.length) throw new Error(pt ? "Nenhum novo grupo com dois favoritos semelhantes." : "No new matching pairs.");
      if (!window.confirm((pt ? "Organizar favoritos?" : "Group favorites?")+"\n"+result.names.join("\n"))) return;
      await ipc.saveLayout(result.layout);
      await patchSettings(s=>({...s, dockGroups:result.groups,appGroups:result.assignments}));
    })}>{pt ? "Sugerir pastas para favoritos" : "Suggest folders for favorites"}</button>
    <h3>Windows</h3>
    <button onClick={() => void run(() => ipc.openTarget("ms-settings:startupapps"))}>{pt ? "Gerenciar aplicativos de inicialização" : "Manage startup apps"}</button>
    <button onClick={() => void run(() => ipc.openTarget("ms-settings:privacy-webcam"))}>{pt ? "Acesso à câmera" : "Camera access"}</button>
    <button onClick={() => void run(() => ipc.openTarget("ms-settings:notifications"))}>{pt ? "Notificações do Windows" : "Windows notifications"}</button>
    <h3>{pt ? "Cópia local do layout e ajustes" : "Local layout and settings backup"}</h3>
    <div className="flex gap-2">
      <button disabled={busy} onClick={() => void run(() => ipc.controlBackup(false, prefs))}>{pt ? "Salvar cópia" : "Save backup"}</button>
      <button disabled={busy} onClick={() => {
        if (window.confirm(pt ? "Substituir layout e configurações pela última cópia?" : "Replace layout and settings with the last backup?"))
          void run(async () => savePrefs(normalizePrefs(await ipc.controlBackup(true, null))));
      }}>{pt ? "Restaurar" : "Restore"}</button>
    </div>
    <button onClick={()=>savePrefs(defaults)}>{pt ? "Redefinir preferências da Central" : "Reset control preferences"}</button>
    <output role="status" className="break-words text-xs">{status}</output>
  </div>;
}
