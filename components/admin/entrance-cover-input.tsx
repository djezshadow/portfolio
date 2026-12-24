"use client";

import { PhotoFileInput } from "@/components/admin/photo-file-input";
import { useEffect, useState } from "react";

export function EntranceCoverInput({ name, label, saved }: { name: string; label: string; saved?: string }) {
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState<string>();
  const [reset, setReset] = useState(false);

  useEffect(() => {
    if (!file) {
      setPreview(undefined);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const image = preview ?? (!reset ? saved : undefined);
  return <div className="space-y-2">
    {image && <img src={image} alt={label} className="aspect-video w-full rounded-xl object-cover" />}
    <label className="block">{label}<PhotoFileInput className="mt-2 block w-full" name={name} accept="image/*"
      onChange={(event) => setFile(event.target.files?.[0])} /></label>
    <label className="flex gap-2 text-sm"><input type="checkbox" name={`reset-${name}`} disabled={Boolean(file)}
      checked={!file && reset} onChange={(event) => setReset(event.target.checked)} /> Usar la portada de la categoría</label>
  </div>;
}
