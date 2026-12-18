import type { AppEntry, LayoutItem, Settings } from "../types/lucent";
import { groupsOf } from "./organization.ts";

const rules: [string,string,string,RegExp][] = [
  ["web","Navegadores","Browsers",/\b(chrome|firefox|msedge|edge|brave|opera|vivaldi)\b/i],
  ["chat","Conversas","Chat",/\b(teams|discord|telegram|whatsapp|slack|zoom|signal)\b/i],
  ["games","Jogos","Gaming",/\b(steam|xbox|epicgameslauncher|epic games|gog galaxy|battle\.net|riot client)\b/i],
  ["media","Mídia","Media",/\b(spotify|vlc|itunes|music|netflix|foobar2000|youtube)\b/i],
  ["work","Produtividade","Productivity",/\b(word|winword|excel|outlook|powerpnt|powerpoint|onenote|notion|obsidian|code|devenv)\b/i],
];

export function suggestFolders(apps: AppEntry[], settings: Settings, layout: LayoutItem[], pt: boolean) {
  const groups = groupsOf(settings.dockGroups);
  const assignments = {...settings.appGroups};
  const next = [...layout];
  const names: string[] = [];
  for (const [kind, local, en, match] of rules) {
    const id = "smart-"+kind;
    const existing = groups.find(g => g.id === id);
    const candidates = apps.filter(a => a.pinnedPath && !assignments[a.id] && match.test(a.name+" "+(a.exePath?.split("\\").pop() ?? "")));
    if (!candidates.length || (!existing && (candidates.length < 2 || groups.length >= 12))) continue;
    const name = existing?.name ?? (pt ? local : en);
    if (!existing && groups.some(g => g.name === name)) continue;
    if (!existing) groups.push({id,name});
    if (!next.some(item => item.collectionId === id))
      next.push({instanceId:"collection-"+id,widgetId:"collection",collectionId:id,span:"2x1"});
    for (const app of candidates) assignments[app.id] = id;
    names.push(name+" · "+candidates.map(a=>a.name).join(", "));
  }
  return {groups,assignments,layout:next,names};
}
