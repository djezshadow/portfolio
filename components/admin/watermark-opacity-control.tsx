import { useId } from "react";

export function WatermarkOpacityControl({ value, onChange, minimum = 0, disabled, onReset, name }: {
  value: number; onChange: (value: number) => void; minimum?: number;
  disabled?: boolean; onReset?: () => void; name?: string;
}) {
  const id = useId();
  return <div className="rounded-xl border border-current/25 p-3">
    <div className="flex items-center justify-between gap-3 text-sm font-medium">
      <label htmlFor={id}>Opacidad de la marca</label>
      <output htmlFor={id} className="rounded-full bg-[var(--accent)] px-3 py-1 tabular-nums text-[var(--bg)]">{value}%</output>
    </div>
    <input id={id} name={name} type="range" min={minimum} max={100} step={1} value={value} disabled={disabled}
      onChange={(event) => onChange(Number(event.target.value))}
      className="block h-11 w-full cursor-pointer accent-[var(--accent)] focus-visible:outline focus-visible:outline-2 disabled:cursor-default disabled:opacity-50" />
    {onReset && <button type="button" onClick={onReset} disabled={disabled} className="min-h-11 px-1 text-sm underline disabled:opacity-50">
      Usar opacidad general
    </button>}
  </div>;
}
