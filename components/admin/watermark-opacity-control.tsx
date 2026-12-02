import { useId } from "react";

type ControlProps = {
  value: number; onChange: (value: number) => void; minimum?: number;
  disabled?: boolean; onReset?: () => void; name?: string;
};

export function WatermarkOpacityControl(props: ControlProps) {
  return <WatermarkSlider {...props} label="Opacidad de la marca" resetLabel="Usar opacidad general" />;
}

export function WatermarkScaleControl(props: ControlProps) {
  return <WatermarkSlider {...props} minimum={props.minimum ?? 3} maximum={60} step={0.5}
    label="Escala de la marca" resetLabel="Usar escala general" />;
}

function WatermarkSlider({ value, onChange, minimum = 0, maximum = 100, step = 1, disabled, onReset, name, label, resetLabel }: ControlProps & {
  maximum?: number; step?: number; label: string; resetLabel: string;
}) {
  const id = useId();
  return <div className="rounded-xl border border-current/25 p-3">
    <div className="flex items-center justify-between gap-3 text-sm font-medium">
      <label htmlFor={id}>{label}</label>
      <output htmlFor={id} className="rounded-full bg-[var(--accent)] px-3 py-1 tabular-nums text-[var(--bg)]">{value}%</output>
    </div>
    <input id={id} name={name} type="range" min={minimum} max={maximum} step={step} value={value} disabled={disabled}
      onChange={(event) => onChange(Number(event.target.value))}
      className="block h-11 w-full cursor-pointer accent-[var(--accent)] focus-visible:outline focus-visible:outline-2 disabled:cursor-default disabled:opacity-50" />
    {onReset && <button type="button" onClick={onReset} disabled={disabled} className="min-h-11 px-1 text-sm underline disabled:opacity-50">
      {resetLabel}
    </button>}
  </div>;
}
