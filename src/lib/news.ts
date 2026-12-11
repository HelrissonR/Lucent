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
export type Headline = { title: string; url: string; source: string; published: string | null; image?: string | null; body?: string; bodyKind?: "content" | "summary" | "article"; topic?: string; truncated?: boolean };

function entities(text: string): string {
  return text.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (raw, token: string) => {
    if (token[0] !== "#") return ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " } as Record<string, string>)[token.toLowerCase()] ?? raw;
    const code = parseInt(token.slice(token[1]?.toLowerCase() === "x" ? 2 : 1), token[1]?.toLowerCase() === "x" ? 16 : 10);
    return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : "";
  });
}

/** Plain text extraction only. The result is rendered by React, never as HTML. */
export function readerText(html: string): string {
  return entities(html.slice(0, 256_000)
    .replace(/<(script|style|iframe|object|svg|noscript)\b[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<br\s*\/?\s*>/gi, "\n").replace(/<\/(p|div|h[1-6]|li|blockquote)>/gi, "\n\n")
    .replace(/<[^>]*>/g, ""))
    .replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function illustrationUrl(value: string | null | undefined): string | null {
  if (!value || value.length > 2048) return null;
  try {
    const url = new URL(entities(value));
    if (url.protocol !== "https:" || url.username || url.password || url.hash || !/\.(jpe?g|png|webp|gif|avif)$/i.test(url.pathname)) return null;
    if (!url.hostname.includes(".") || /(^[\d.]+$|:|\.local$|\.localhost$)/i.test(url.hostname)) return null;
    return url.href;
  } catch { return null; }
}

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
      const content = child(item, "encoded")?.textContent ?? child(item, "content")?.textContent;
      const summary = child(item, "description")?.textContent ?? child(item, "summary")?.textContent ?? "";
      const html = content || summary;
      const text = readerText(html);
      const media = Array.from(item.children).find((el) => ["thumbnail", "enclosure", "content"].includes(el.localName) && el.hasAttribute("url"));
      const rawImage = media?.getAttribute("url") ?? html.match(/<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/i)?.[1];
      result.push({ title, url: safeEndpoint(link), source, published: Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : null,
        body: text.slice(0, 24_000), bodyKind: content ? "content" : "summary", image: illustrationUrl(rawImage) ?? illustrationUrl(html.match(/<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/i)?.[1]), truncated: text.length > 24_000 });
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


/** Extract public article text without ever inserting or navigating to remote HTML. */
export function articleText(html: string): string | null {
  const cleaned = html.slice(0, 2 * 1024 * 1024).replace(/<(script|style|iframe|object|svg|noscript|nav|header|footer|aside|form)\b[\s\S]*?<\/\1\s*>/gi, "");
  const body = cleaned.match(/<article\b[^>]*>([\s\S]*?)<\/article\s*>/i)?.[1] ?? cleaned.match(/<main\b[^>]*>([\s\S]*?)<\/main\s*>/i)?.[1];
  if (!body) return null;
  const text = readerText(body.replace(/<h1\b[^>]*>[\s\S]*?<\/h1\s*>/gi, ""));
  return text.length >= 160 ? text.slice(0, 48_000) : null;
}
