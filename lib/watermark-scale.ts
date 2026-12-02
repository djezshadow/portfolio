export function isWatermarkScale(value: number, minimum = 3) {
  return Number.isFinite(value) && value >= minimum && value <= 60 && Number.isInteger(value * 2);
}

export function readWatermarkScale(query: URLSearchParams, minimum = 3) {
  const value = Number(query.get("scale"));
  return isWatermarkScale(value, minimum) ? value : null;
}
