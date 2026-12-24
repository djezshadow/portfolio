"use client";

import { useEffect, useRef, useState, type ComponentPropsWithRef } from "react";

export function PhotoFileInput({ ref, onChange, multiple, className, ...props }:
  Omit<ComponentPropsWithRef<"input">, "type">) {
  const input = useRef<HTMLInputElement | null>(null);
  const [selection, setSelection] = useState("");

  useEffect(() => {
    const form = input.current?.form;
    const clear = () => setSelection("");
    form?.addEventListener("reset", clear);
    return () => form?.removeEventListener("reset", clear);
  }, []);

  const label = multiple ? "Elegir fotos" : "Elegir imagen";
  return <span className={`inline-flex max-w-full flex-wrap items-center gap-2 align-middle ${className ?? ""}`}>
    <span className="relative inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--bg)] hover:brightness-110 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--accent)] has-disabled:opacity-50">
      <span aria-hidden="true">↑</span>
      <span aria-hidden="true">{label}</span>
      <input {...props} type="file" multiple={multiple}
        aria-label={props["aria-label"] ?? label}
        ref={(element) => {
          input.current = element;
          if (typeof ref === "function") return ref(element);
          if (ref) ref.current = element;
        }}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-default"
        onChange={(event) => {
          const files = event.currentTarget.files;
          setSelection(files && files.length > 1 ? `${files.length} fotos seleccionadas` : files?.[0]?.name ?? "");
          onChange?.(event);
        }} />
    </span>
    {selection && <span className="min-w-0 break-all text-xs font-normal text-[var(--ink-muted)]">{selection}</span>}
  </span>;
}
