"use client";

import { useEffect, useState } from "react";

export function watermarkNeighbors<T>(photos: T[], index: number) {
  if (index < 0) return [];
  const neighbors: T[] = [];
  for (let distance = 1; distance <= 5; distance++) {
    if (index + distance < photos.length) neighbors.push(photos[index + distance]);
    if (index - distance >= 0) neighbors.push(photos[index - distance]);
  }
  return neighbors;
}

type Preview = { controller: AbortController; promise: Promise<string>; url?: string };

export class WatermarkPreviewCache {
  private entries = new Map<string, Preview>();

  load(src: string) {
    const cached = this.entries.get(src);
    if (cached) return cached.promise;
    const controller = new AbortController();
    const entry: Preview = { controller, promise: this.fetch(src, controller.signal) };
    this.entries.set(src, entry);
    entry.promise.then((url) => {
      if (this.entries.get(src) === entry) entry.url = url;
      else URL.revokeObjectURL(url);
    }, () => {
      if (this.entries.get(src) === entry) this.entries.delete(src);
    });
    return entry.promise;
  }

  private async fetch(src: string, signal: AbortSignal) {
    const response = await fetch(src, { signal, cache: "no-store" });
    if (!response.ok || !response.headers.get("content-type")?.startsWith("image/")) {
      const detail = await response.json().catch(() => null);
      const messages: Record<string, string> = {
        "session-required": "Volvé a iniciar sesión para cargar la vista previa.",
        "original-unavailable": "No se pudo leer la foto original del almacenamiento.",
        "photo-unavailable": "La foto ya no está disponible para editar.",
        "image-processing": "El servidor no pudo procesar esta imagen.",
        maintenance: "El sitio está en mantenimiento.",
      };
      const code = detail?.error;
      throw new Error((typeof code === "string" && Object.hasOwn(messages, code) ? messages[code] : undefined)
        ?? `No se pudo cargar la vista previa (HTTP ${response.status}).`);
    }
    const image = await response.blob();
    if (!image.size) throw new Error("La vista previa está vacía.");
    return URL.createObjectURL(image);
  }

  retain(sources: string[]) {
    const retained = new Set(sources);
    for (const [src, entry] of this.entries) {
      if (retained.has(src)) continue;
      this.entries.delete(src);
      entry.controller.abort();
      if (entry.url) URL.revokeObjectURL(entry.url);
    }
  }
}

export function useWatermarkPreviewCache(current: string | undefined, neighbors: string[]) {
  const [cache] = useState(() => new WatermarkPreviewCache());
  const neighborKey = JSON.stringify(neighbors);

  useEffect(() => () => cache.retain([]), [cache]);

  useEffect(() => {
    if (!current) {
      cache.retain([]);
      return;
    }
    const active = current;
    const queue = JSON.parse(neighborKey) as string[];
    cache.retain([current, ...queue]);
    let canceled = false;
    async function preload() {
      await cache.load(active).catch(() => {});
      if (canceled) return;
      async function worker() {
        while (!canceled) {
          const src = queue.shift();
          if (!src) return;
          await cache.load(src).catch(() => {});
        }
      }
      await Promise.all([worker(), worker()]);
    }
    void preload();
    return () => { canceled = true; };
  }, [cache, current, neighborKey]);

  return cache;
}
