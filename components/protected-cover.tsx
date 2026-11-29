"use client";

import { useEffect, useRef } from "react";
import { createAlbumImageKeys, deriveAlbumImageKey, exportAlbumPublicKey, importAlbumPublicKey } from "@/lib/album-image-crypto";

export function ProtectedCover({ token, className, eager = false }: { token: string; className?: string; eager?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const controller = new AbortController();
    async function draw() {
      try {
        const keys = await createAlbumImageKeys();
        const response = await fetch("/api/protected-cover", {
          method: "POST", headers: { "x-cover-key": await exportAlbumPublicKey(keys.publicKey) },
          body: token, signal: controller.signal,
        });
        const serverKey = response.headers.get("x-cover-key");
        if (!response.ok || !serverKey) return;
        const key = await deriveAlbumImageKey(await importAlbumPublicKey(serverKey), keys.privateKey, "decrypt");
        const packet = await response.arrayBuffer();
        const data = await crypto.subtle.decrypt({ name: "AES-GCM", iv: new Uint8Array(packet, 0, 12) }, key, packet.slice(12));
        const bitmap = await createImageBitmap(new Blob([data]));
        try {
          if (controller.signal.aborted || !canvas) return;
          canvas.width = bitmap.width;
          canvas.height = bitmap.height;
          canvas.getContext("2d")?.drawImage(bitmap, 0, 0);
        } finally {
          bitmap.close();
        }
      } catch {
        // The card keeps its background, accessible title and action.
      }
    }
    const observer = eager ? null : new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      observer?.disconnect();
      void draw();
    }, { rootMargin: "160px" });
    if (observer) observer.observe(canvas);
    else void draw();
    return () => { observer?.disconnect(); controller.abort(); };
  }, [eager, token]);

  return <canvas ref={ref} aria-hidden="true" className={className} />;
}
