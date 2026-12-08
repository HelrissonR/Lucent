/** No credentials, token queries, redirects or ambient cookies in optional remote widgets. */
export function safeEndpoint(value: string): string {
  const url = new URL(value.trim());
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) throw new Error("unsupported endpoint");
  return url.href;
}

export type NewsItem = { title: string; url: string };
export function newsItems(value: unknown): NewsItem[] {
  if (!value || typeof value !== "object") throw new Error("invalid feed");
  const feed = value as { version?: unknown; items?: unknown };
  if (!["https://jsonfeed.org/version/1", "https://jsonfeed.org/version/1.1"].includes(String(feed.version)) || !Array.isArray(feed.items)) throw new Error("invalid feed");
  const result: NewsItem[] = [];
  for (const item of feed.items.slice(0, 200)) {
    if (!item || typeof item.title !== "string" || !item.title.trim() || typeof item.url !== "string") continue;
    try {
      result.push({ title: item.title.trim().slice(0, 300), url: safeEndpoint(item.url) });
      if (result.length === 20) break;
    } catch { /* Unsafe links never reach the shell opener. */ }
  }
  return result;
}

/** Enforce the cap while streaming, even when Content-Length is missing or incorrect. */
export async function readLimited(response: Response, limit: number): Promise<Uint8Array<ArrayBuffer>> {
  if (!response.ok || !response.body) throw new Error("response unavailable");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      length += part.value.byteLength;
      if (length > limit) throw new Error("response too large");
      chunks.push(part.value);
    }
  } finally { await reader.cancel().catch(() => undefined); reader.releaseLock(); }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return bytes;
}

export async function loadRemote(endpoint: string, signal: AbortSignal, camera: boolean) {
  const response = await fetch(safeEndpoint(endpoint), {
    signal, credentials: "omit", redirect: "error", referrerPolicy: "no-referrer", cache: "no-store",
    headers: { Accept: camera ? "image/jpeg, image/png" : "application/feed+json, application/json" },
  });
  const type = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (camera && type !== "image/jpeg" && type !== "image/png") {
    await response.body?.cancel();
    throw new Error("unsupported image");
  }
  const bytes = await readLimited(response, camera ? 4 * 1024 * 1024 : 512 * 1024);
  return camera ? new Blob([bytes], { type }) : newsItems(JSON.parse(new TextDecoder().decode(bytes)));
}
