import { invoke } from "@tauri-apps/api/core";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { FileText, FolderOpen, GripHorizontal, Monitor, Plus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { WidgetCard } from "../components/ui";
import { useI18n } from "../i18n";
import { useSettings } from "../lib/hooks";
import { ipc } from "../lib/ipc";
import type { WidgetProps } from "../types/lucent";

import { dropTarget, sections, fileName, type Group } from "../lib/desktopBoard";

export function BoardWidget({ preview, span }: WidgetProps) {
  const { t } = useI18n();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (preview) return;
    // Let the dock draw before creating additional WebView2 renderers.
    const timer = window.setTimeout(() => {
      void invoke("restore_boards").catch(() => setFailed(true));
    }, 650);
    return () => window.clearTimeout(timer);
  }, [preview]);
  return <WidgetCard span={span} title={failed ? t("news.panelFailed") : t("widget.board.desc")}
    onClick={() => !preview && void ipc.openWindow("board").catch(() => setFailed(true))}>
    <FolderOpen size={18} style={{ color: "var(--lb-accent)" }} />
    {span !== "1x1" && <span className="truncate">{t("widget.board.name")}</span>}
  </WidgetCard>;
}

export default function DesktopBoard() {
  const pt = useSettings()?.language === "pt";
  const { t } = useI18n();
  const [groups, setGroups] = useState<Group[]>([]);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [name, setName] = useState("");
  const [over, setOver] = useState<number>();
  const [adding, setAdding] = useState<number>();
  const [path, setPath] = useState("");
  const current = useRef<Group[]>([]);
  const revision = useRef(0);
  const own = Number(getCurrentWindow().label.split("-")[1]) || undefined;
  const visible = own ? groups.filter(g => g.id === own) : groups;
  const words = (br: string, en: string) => pt ? br : en;

  async function refresh() {
    const seq = ++revision.current;
    try {
      const data = await invoke<Group[]>("desktop_board", { action:"list", id:own ?? null });
      if (seq !== revision.current) return;
      current.current = data;
      setGroups(data);
    } catch { setError("read"); }
  }

  async function change(action: string, id?: number, value?: string, paths?: string[]) {
    try {
      await invoke("desktop_board", {action, id: id ?? null, value: value ?? null, paths: paths ?? null});
      setError("");
      if (action === "add") setQuery("");
      if (action !== "reveal" && !(own && action === "hide")) await refresh();
      return true;
    } catch (err) {
      setError(String(err));
      return false;
    }
  }

  useEffect(() => {
    const win = getCurrentWindow();
    let live = true;
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (live) void invoke("desktop_board",{action:"remember",id:own}).catch(()=>setError("save"));
      },180);
    };
    let last = "", time = 0;
    const receive: Parameters<typeof win.onDragDropEvent>[0] = ({payload}) => {
      if (!live) return;
      if (payload.type === "leave") return setOver(undefined);
      const {x,y} = payload.position;
      const hit = own ? undefined : document.elementFromPoint(x/devicePixelRatio,y/devicePixelRatio)
        ?.closest<HTMLElement>("[data-container]");
      const id = dropTarget(own,Number(hit?.dataset.container),current.current);
      if (payload.type !== "drop") return setOver(id);
      setOver(undefined);
      if (!id) return setError("target");
      // Some runtimes deliver the same drop through both the window and the webview.
      const key = JSON.stringify([id,payload.paths]);
      if (last === key && performance.now()-time < 300) return;
      last = key;
      time = performance.now();
      void change("add",id,undefined,payload.paths);
    };
    const subscriptions = [
      listen("board:changed",()=>{if(live) void refresh();}),
      win.onDragDropEvent(receive),
      getCurrentWebview().onDragDropEvent(receive),
      getCurrentWebviewWindow().onDragDropEvent(receive),
      ...(own ? [win.onMoved(schedule),win.onResized(schedule)] : []),
    ];
    const stops = subscriptions.map(p=>p.catch(()=>{ if(live) setError("events"); return ()=>{}; }));
    void refresh();
    return () => {
      live=false;
      ++revision.current;
      clearTimeout(timer);
      for (const stop of stops) void stop.then(fn=>fn());
    };
  },[own]);

  const remove = words("Remover referência","Remove reference");
  const hint = words("Arraste arquivos ou pastas. Clique para localizar no Explorador.","Drop files or folders. Click to reveal in Explorer.");
  return <main className={`lb-board ${own ? "lb-board-single" : ""} ${own && over ? "is-over" : ""}`}>
    <header onMouseDown={e => {
      if (e.button === 0 && !(e.target as Element).closest("button, input, select")) void getCurrentWindow().startDragging();
    }}>
      <GripHorizontal size={17}/>
      <strong className="flex-1 truncate">{own ? visible[0]?.name : t("widget.board.name")}</strong>
      <button title={own ? words("Recolher ao gerenciador","Return to manager") : words("Fechar","Close")}
        onClick={()=>own ? void change("hide",own) : void ipc.closeWindow("board")}><X size={17}/></button>
    </header>
    <form onSubmit={async e=>{
      e.preventDefault();
      if (!own && name.trim() && await change("create",undefined,name)) setName("");
    }}>
      {!own && <>
        <input maxLength={48} value={name} onChange={e=>setName(e.target.value)}
          placeholder={words("Novo contêiner","New container")}/>
        <button disabled={!name.trim()} aria-label={words("Criar","Create")}><Plus size={17}/></button>
      </>}
      <input type="search" placeholder={words("Buscar arquivos","Search files")} value={query} onChange={e=>setQuery(e.target.value)}/>
    </form>
    {!own && <p className="lb-muted">{hint}</p>}
    {error && <p role="alert" onClick={()=>setError("")}>{error==="target"
      ? words("Solte sobre um grupo.","Drop on a group.")
      : error==="path" ? words("Use caminhos locais sem % ou endereços de rede.","Use local paths without % or network shares.")
      : error==="limit" ? words("Limite de 32 grupos, 256 itens por grupo ou 1 MiB atingido.","Group, item or size limit reached.")
      : error==="missing" ? words("Arquivo ou grupo indisponível.","Item unavailable.")
      : words("Ação indisponível. Tente novamente ou use + para adicionar pelo caminho.","Unable to complete action. Try again or use + to add by path.")}</p>}
    <div className="lb-board-grid lb-thin-scroll">
      {visible.map(g=><section key={g.id} data-container={g.id} className={over===g.id ? "is-over" : ""}>
        {!own && <div><strong className="truncate flex-1">{g.name}</strong><small>{g.paths.length}</small>
          <button aria-pressed={g.detached} title={g.detached ? words("Recolher","Hide") : words("Mostrar na área de trabalho","Show on desktop")}
            onClick={()=>void change(g.detached?"hide":"show",g.id)}><Monitor size={16}/></button>
          {!g.paths.length && !g.detached && <button title={words("Excluir grupo vazio","Remove empty group")} onClick={()=>void change("delete",g.id)}><X size={14}/></button>}
        </div>}
        <div>
          <select aria-label={words("Organizar","Group by")} value={g.sort || "manual"} onChange={e=>void change("sort",g.id,e.target.value)}>
            <option value="manual">{words("Ordem de adição","Added order")}</option>
            <option value="category">{words("Categoria","Category")}</option>
            <option value="extension">{words("Extensão","Extension")}</option>
          </select>
          <button title={words("Adicionar por caminho","Add by path")} onClick={()=>{setAdding(adding===g.id?undefined:g.id);setPath("");}}><Plus size={15}/></button>
        </div>
        {adding===g.id && <form onSubmit={async e=>{
          e.preventDefault();
          if (path.trim() && await change("add",g.id,undefined,[path.trim()])) {setPath("");setAdding(undefined);}
        }}><input autoFocus placeholder={words("Cole o caminho local","Paste local path")} value={path} onChange={e=>setPath(e.target.value)}/><button>OK</button></form>}
        {!g.paths.length && <p className="lb-muted text-center py-4">{own ? hint : words("Solte aqui","Drop here")}</p>}
        {sections(g,pt,query).map(([title,paths])=><article key={title}>
          {title && <h4>{title} · {paths.length}</h4>}
          {paths.map(item=><div key={item}>
            <button className="flex-1 min-w-0" title={item} onClick={()=>void change("reveal",g.id,item)}>
              <FileText size={15} className="shrink-0"/><span className="truncate">{fileName(item)}</span>
            </button>
            <button aria-label={remove} title={remove} onClick={()=>void change("remove",g.id,item)}><X size={13}/></button>
          </div>)}
        </article>)}
      </section>)}
    </div>
  </main>;
}
