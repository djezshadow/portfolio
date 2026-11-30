export type WatermarkPoint = { x: number; y: number };

export function watermarkPresetPoint(position: string): WatermarkPoint {
  return {
    x: position.endsWith("left") ? 0 : position.endsWith("right") ? 1 : 0.5,
    y: position.startsWith("top") ? 0 : position.startsWith("bottom") ? 1 : 0.5,
  };
}

export function watermarkPoint(x: unknown, y: unknown): WatermarkPoint | undefined {
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y)
    || x < 0 || x > 1 || y < 0 || y > 1) return undefined;
  return { x, y };
}

export function readWatermarkPoint(params: Pick<URLSearchParams, "get"> | Pick<FormData, "get">) {
  const x = params.get("x");
  const y = params.get("y");
  return typeof x === "string" && x.trim() && typeof y === "string" && y.trim()
    ? watermarkPoint(Number(x), Number(y)) : undefined;
}
