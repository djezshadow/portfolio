import { createAlbumImageKeys, deriveAlbumImageKey, exportAlbumPublicKey, importAlbumPublicKey } from "@/lib/album-image-crypto";
import { readProtectedCover } from "@/lib/protected-cover";
import { isCoverVariant } from "@/lib/cover-variants";
import { GET as renderProjectCover } from "@/app/api/project-cover/[id]/route";

export async function POST(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  const clientKey = request.headers.get("x-cover-key");
  const headers = { "Cache-Control": "private, no-store", "Cross-Origin-Resource-Policy": "same-origin" };
  if (!clientKey || (site && site !== "same-origin")) return new Response(null, { status: 404, headers });
  try {
    const token = await request.text();
    if (token.length > 2048) return new Response(null, { status: 400, headers });
    const variant = request.headers.get("x-cover-variant");
    const source = await readProtectedCover(token, isCoverVariant(variant) ? variant : "desktop",
      request.headers.get("x-portfolio-cover-owner") === "about" ? "about" : undefined);
    if (!source) return new Response(null, { status: 404, headers });
    const viewer = await importAlbumPublicKey(clientKey);
    const url = new URL(source, request.url);
    const project = url.origin === new URL(request.url).origin && /^\/api\/project-cover\/([a-z0-9_-]+)$/i.exec(url.pathname);
    const remote = url.protocol === "https:" && !url.username && !url.password && !url.port &&
      (url.hostname.endsWith(".public.blob.vercel-storage.com") || url.hostname === "img.youtube.com");
    if (!project && !remote) return new Response(null, { status: 404, headers });
    const image = project
      ? await renderProjectCover(new Request(url), { params: Promise.resolve({ id: project[1] }) })
      : await fetch(url, { redirect: "error", signal: AbortSignal.timeout(7000), next: { revalidate: 300 } });
    const length = Number(image.headers.get("content-length"));
    if (!image.ok || !image.headers.get("content-type")?.startsWith("image/") || length > 8_000_000) {
      return new Response(null, { status: 404, headers });
    }
    const bytes = await image.arrayBuffer();
    if (bytes.byteLength > 8_000_000) return new Response(null, { status: 413, headers });
    const keys = await createAlbumImageKeys();
    const key = await deriveAlbumImageKey(viewer, keys.privateKey, "encrypt");
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, bytes);
    const packet = new Uint8Array(12 + encrypted.byteLength);
    packet.set(iv);
    packet.set(new Uint8Array(encrypted), 12);
    return new Response(packet, { headers: {
      ...headers, "Content-Type": "application/octet-stream", "X-Content-Type-Options": "nosniff",
      "X-Cover-Key": await exportAlbumPublicKey(keys.publicKey),
    } });
  } catch {
    return new Response(null, { status: 404, headers });
  }
}
