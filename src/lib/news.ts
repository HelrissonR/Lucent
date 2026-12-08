import { safeEndpoint } from "./remoteWidgets.ts";

export const NEWS_TOPICS = [
  { id: "technology", source: "Tecnoblog" },
  { id: "concursos", source: "Notícias Concursos" },
  { id: "ai", source: "Olhar Digital" },
  { id: "cars", source: "Motor1 Brasil" },
  { id: "motorcycles", source: "Motonline" },
  { id: "streaming", source: "Olhar Digital" },
] as const;
export type NewsTopic = typeof NEWS_TOPICS[number]["id"];
export type Headline = { title: string; url: string; source: string; published: string | null };

/** Inert XML only: no HTML insertion, DTDs, entities, images or embedded content. */
export function parseNewsXml(xml: string, source: string): Headline[] {
  if (/<!\s*(DOCTYPE|ENTITY)\b/i.test(xml) || new TextEncoder().encode(xml).length > 2 * 1024 * 1024) throw new Error("unsupported feed");
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new Error("invalid XML");
  const root = doc.documentElement;
  const child = (node: Element, name: string) => Array.from(node.children).find((el) => el.localName === name);
  const atom = root.localName === "feed";
  const container = atom ? root : root.localName === "rss" ? child(root, "channel") : null;
  if (!container) throw new Error("unsupported feed");
  const items = Array.from(container.children).filter((el) => el.localName === (atom ? "entry" : "item")).slice(0, 100);
  const result: Headline[] = [];
  for (const item of items) {
    const title = child(item, "title")?.textContent?.trim().slice(0, 300);
    const link = atom
      ? Array.from(item.children).find((el) => el.localName === "link" && (!el.getAttribute("rel") || el.getAttribute("rel") === "alternate"))?.getAttribute("href")
      : child(item, "link")?.textContent?.trim();
    if (!title || !link) continue;
    try {
      const date = child(item, atom ? "published" : "pubDate")?.textContent ?? child(item, "updated")?.textContent;
      const timestamp = date ? Date.parse(date) : NaN;
      result.push({ title, url: safeEndpoint(link), source, published: Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : null });
    } catch { /* Skip unsafe links. Feed bodies are never rendered. */ }
  }
  return result;
}

/** Round robin keeps all requested topics visible; duplicate URLs appear once. */
export function mergeNews(groups: Headline[][]): Headline[] {
  const result: Headline[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < 100 && result.length < 20; i++) {
    for (const group of groups) {
      const item = group[i];
      if (!item || seen.has(item.url)) continue;
      seen.add(item.url);
      result.push(item);
      if (result.length === 20) break;
    }
  }
  return result;
}
