import type { Units } from "./types";

export function feetToInches(feet: number): number {
  return feet * 12;
}

export function formatLength(feet: number, units: Units): string {
  if (units === "metric") {
    const meters = feet * 0.3048;
    if (Math.abs(meters) >= 1) return `${meters.toFixed(2)} m`;
    return `${(meters * 100).toFixed(1)} cm`;
  }
  const totalIn = Math.round(feet * 12 * 8) / 8;
  const sign = totalIn < 0 ? "-" : "";
  const abs = Math.abs(totalIn);
  const ft = Math.floor(abs / 12);
  const inches = Math.round((abs - ft * 12) * 8) / 8;
  if (ft === 0) return `${sign}${inches}"`;
  if (inches === 0) return `${sign}${ft}'`;
  return `${sign}${ft}' ${inches}"`;
}

export function splitFeetInches(feet: number): { ft: number; inch: number } {
  const totalIn = Math.round(feet * 12 * 100) / 100;
  const sign = totalIn < 0 ? -1 : 1;
  const abs = Math.abs(totalIn);
  let ft = Math.floor(abs / 12 + 1e-6);
  let inch = Math.round((abs - ft * 12) * 100) / 100;
  if (inch >= 12) {
    ft += 1;
    inch = 0;
  }
  return { ft: sign * ft, inch };
}

export function fromFeetInches(ft: number, inch: number): number {
  return ft + inch / 12;
}

export function metersToFeet(meters: number): number {
  return meters / 0.3048;
}

export function feetToMeters(feet: number): number {
  return feet * 0.3048;
}

export function clampDim(feet: number, min = 0.05, max = 60): number {
  if (!Number.isFinite(feet)) return min;
  return Math.min(max, Math.max(min, feet));
}
