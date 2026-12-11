import { invoke } from "@tauri-apps/api/core";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { FileText, FolderOpen, GripHorizontal, Monitor, Plus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { WidgetCard } from "../components/ui";
import { useI18n } from "../i18n";
import { useSettings } from "../lib/hooks";
import { ipc } from "../lib/ipc";
import type { WidgetProps } from "../types/lucent";

import { addReferences, type Group } from "../lib/desktopBoard";
const request = (groups?: Group[], reveal?: string, desktop?: boolean) =>
  invoke<Group[]>("desktop_board", { groups: groups ?? null, reveal: reveal ?? null, desktop: desktop ?? null });

export function BoardWidget({ preview, span }: WidgetProps) {
  const { t } = useI18n();
  const [failed, setFailed] = useState(false);
  return <WidgetCard span={span} title={failed ? t("news.panelFailed") : t("widget.board.desc")}
    onClick={() => !preview && void ipc.openWindow("board").catch(() => setFailed(true))}>
    <FolderOpen size={18} style={{ color: "var(--lb-accent)" }} />
    {span !== "1x1" && <span className="truncate">{t("widget.board.name")}</span>}
  </WidgetCard>;
}

export default function DesktopBoard() {
  const pt = useSettings()?.language === "pt";
  const { t } = useI18n();
  const [groups, setGroups] = useState<Group[]>();
  const [error, setError] = useState(false);
  const [query, setQuery] = useState("");
  const [name, setName] = useState("");
  const [over, setOver] = useState(-1);
  const busy = useRef(false);
  const [desktop, setDesktop] = useState(false);
  const [saving, setSaving] = useState(false);
  const current = useRef<Group[] | undefined>(undefined);

  async function save(next: Group[]) {
    if (busy.current || !current.current) return false;
    busy.current = true;
    setSaving(true);
    try {
      current.current = await request(next);
      setGroups(current.current);
      setError(false);
      return true;
    } catch {
      setError(true);
      return false;
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  useEffect(() => {
    let live = true;
    request().then(data => {
      if (live) { current.current = data; setGroups(data); }
    }).catch(() => live && setError(true));
    const off = getCurrentWebview().onDragDropEvent(({ payload }) => {
      if (!live || !current.current) return;
      if (payload.type === "leave") return setOver(-1);
      const { x, y } = payload.position;
      const target = document.elementFromPoint(x / devicePixelRatio, y / devicePixelRatio)
        ?.closest<HTMLElement>("[data-container]");
      const index = Number(target?.dataset.container ?? -1);
      if (payload.type !== "drop") return setOver(index);
      setOver(-1);
      const group = current.current[index];
      if (!group || busy.current) return setError(true);
      setQuery("");
      void save(addReferences(current.current, index, payload.paths));
    });
    return () => { live = false; void off.then(stop => stop()); };
  }, []);

  const remove = pt ? "Remover referência" : "Remove reference";
  return <main className="lb-board">
    <header onMouseDown={e => {
      if (e.button === 0 && !(e.target as Element).closest("button")) void getCurrentWindow().startDragging();
    }}>
      <GripHorizontal size={17}/><strong className="flex-1 truncate">{t("widget.board.name")}</strong>
      <button aria-pressed={desktop} title={pt ? "Manter sob as outras janelas" : "Keep below other windows"}
        style={{color: desktop ? "var(--lb-accent)" : undefined}}
        onClick={() => void request(undefined,undefined,!desktop).then(()=>setDesktop(!desktop)).catch(()=>setError(true))}>
        <Monitor size={16}/>{pt ? "Área de trabalho" : "Desktop"}
      </button>
      <button disabled={saving} aria-label={pt ? "Fechar" : "Close"} onClick={() => void ipc.closeWindow("board")}><X size={17}/></button>
    </header>
    <form onSubmit={async e => {
      e.preventDefault();
      if (groups && name.trim() && await save([...groups, {name:name.trim(),paths:[]}])) setName("");
    }}>
      <input disabled={saving} maxLength={48} value={name} onChange={e=>setName(e.target.value)}
        placeholder={pt ? "Novo contêiner" : "New container"}/>
      <button disabled={!groups || saving || !name.trim()} aria-label={pt ? "Criar" : "Create"}><Plus size={17}/></button>
      <input type="search" placeholder={pt ? "Buscar arquivos" : "Search files"} value={query} onChange={e=>setQuery(e.target.value)}/>
    </form>
    <p className="lb-muted">{pt ? "Arraste arquivos ou pastas para um grupo. Clique para localizar no Explorador. Os originais ficam no lugar." : "Drop files or folders into a group. Click to reveal in Explorer. Originals stay in place."}</p>
    {error && <p role="alert">{pt ? "Ação indisponível. Confira o caminho local e os limites de 32 grupos e 256 itens por grupo." : "Action unavailable. Check local paths and limits of 32 groups and 256 items each."}</p>}
    <div className="lb-board-grid lb-thin-scroll">
      {groups?.map((g,i) => <section key={i} data-container={i} className={over === i ? "is-over" : ""}>
        <div><strong className="truncate flex-1">{g.name}</strong><small>{g.paths.length}</small>
          {!g.paths.length && <button disabled={saving} aria-label={pt ? "Excluir grupo vazio" : "Delete empty group"} onClick={()=>void save(groups.filter((_,j)=>j!==i))}><X size={14}/></button>}
        </div>
        {!g.paths.length && <p className="lb-muted text-center py-4">{pt ? "Solte aqui" : "Drop here"}</p>}
        {g.paths.filter(p=>p.toLowerCase().includes(query.trim().toLowerCase())).map(path=>
          <div key={path}>
            <button className="flex-1 min-w-0" title={path} onClick={()=>void request(undefined,path).then(()=>setError(false)).catch(()=>setError(true))}>
              <FileText size={15} className="shrink-0"/><span className="truncate">{path.split("\\").pop()}</span>
            </button>
            <button disabled={saving} aria-label={remove} title={remove} onClick={()=>void save(groups.map((item,j)=>j===i ? {...g,paths:g.paths.filter(p=>p!==path)} : item))}><X size={13}/></button>
          </div>)}
      </section>)}
    </div>
  </main>;
}
