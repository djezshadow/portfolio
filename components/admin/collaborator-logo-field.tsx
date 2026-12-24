"use client";

import { PhotoFileInput } from "@/components/admin/photo-file-input";
import { useEffect, useId, useState } from "react";

export function CollaboratorLogoField({ currentLogo, canReframe = false }: {
  currentLogo?: string; canReframe?: boolean;
}) {
  const id = useId();
  const [upload, setUpload] = useState<string>();
  const [reframe, setReframe] = useState(false);
  const [position, setPosition] = useState({ x: 50, y: 50 });
  const source = upload ?? (reframe ? currentLogo : undefined);

  useEffect(() => {
    return () => { if (upload) URL.revokeObjectURL(upload); };
  }, [upload]);

  return <div className="space-y-3">
    <label htmlFor={id} className="block font-mono text-[11px] text-[var(--ink-muted)]">
      {currentLogo ? "Reemplazar logo (opcional)" : "Logo (opcional)"}
    </label>
    <PhotoFileInput id={id} name="logo" accept="image/*" className="w-full font-mono text-sm"
      onChange={(event) => {
        const file = event.currentTarget.files?.[0];
        setUpload(file ? URL.createObjectURL(file) : undefined);
        setPosition({ x: 50, y: 50 });
      }} />
    {currentLogo && canReframe && !upload && <button type="button" className="text-sm underline"
      aria-expanded={reframe}
      onClick={() => {
        setReframe(!reframe);
        setPosition({ x: 50, y: 50 });
      }}>
      {reframe ? "Cancelar encuadre" : "Encuadrar logo guardado"}
    </button>}
    {source && <fieldset className="space-y-3 rounded-xl border border-[var(--glass-border)] p-4">
      <legend className="px-2 text-sm">Encuadre 1:1</legend>
      <img src={source} alt="Vista previa del encuadre cuadrado"
        className="mx-auto aspect-square w-full max-w-52 rounded-lg object-cover"
        style={{ objectPosition: `${position.x}% ${position.y}%` }} />
      {!upload && <input type="hidden" name="reframeLogo" value="1" />}
      <div className="grid gap-2 sm:grid-cols-2">
        {(["x", "y"] as const).map(axis => <label key={axis} className="block text-sm">
          {axis === "x" ? "Posición horizontal" : "Posición vertical"}
          <input type="range" min="0" max="100" name={axis === "x" ? "logoX" : "logoY"}
            value={position[axis]} className="block h-9 w-full accent-[var(--accent)]"
            onChange={(event) => setPosition({ ...position, [axis]: event.currentTarget.valueAsNumber })} />
        </label>)}
      </div>
    </fieldset>}
  </div>;
}
