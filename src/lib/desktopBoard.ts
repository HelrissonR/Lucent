export type Group = { id: number; name: string; paths: string[]; detached: boolean; sort: string };
export const fileName = (path: string) => path.split("\\").pop() || path;
const types = [
  ["Documentos", "Documents", "pdf doc docx odt rtf txt md epub tex pages"],
  ["Planilhas", "Spreadsheets", "csv xls xlsx xlsm ods numbers"],
  ["Apresentações", "Slides", "ppt pptx odp key"],
  ["Imagens", "Images", "png jpg jpeg heic webp gif svg bmp ico tiff raw psd avif"],
  ["Vídeos", "Video", "mp4 avi mkv mov webm flv wmv"],
  ["Áudio", "Audio", "mp3 wav flac m4a aac ogg"],
  ["Compactados", "Archives", "zip rar 7z gz tar bz2 xz"],
  ["Atalhos", "Shortcuts", "lnk url"],
  ["Código", "Code", "html css js ts jsx tsx rs py java json xml cpp cs sql"],
];

export function sections(group: Group, pt: boolean, query: string) {
  const buckets = new Map<string, string[]>();
  const filter = query.trim().toLowerCase();
  for (const path of group.paths) {
    if (!path.toLowerCase().includes(filter)) continue;
    const ext = /^.+\.([^.]+)$/.exec(fileName(path))?.[1]?.toLowerCase();
    let title = "";
    if (group.sort === "extension") {
      title = ext ? "." + ext : pt ? "Sem extensão" : "No extension";
    } else if (group.sort === "category") {
      const match = types.find(([, , list]) => ext && list.split(" ").includes(ext));
      title = match?.[pt ? 0 : 1] ?? (pt ? "Outros" : "Other");
    }
    if (!buckets.has(title)) buckets.set(title, []);
    buckets.get(title)!.push(path);
  }
  const result = [...buckets];
  for (const [title, paths] of result) {
    if (title) paths.sort((a,b) => fileName(a).localeCompare(fileName(b), undefined, {numeric:true}));
  }
  return result.sort(([a],[b]) => a.localeCompare(b));
}

export function dropTarget(own: number | undefined, hit: number, groups: Group[]) {
  if (own) return own;
  if (groups.some(g => g.id === hit)) return hit;
  return groups.length === 1 ? groups[0].id : undefined;
}
