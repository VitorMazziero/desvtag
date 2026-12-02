// Shared helpers for the streamlined 4-step DOE workflow.
import type { DesignSpec, FactorSpec, RowRecord } from "../../services/engine";
import { parseNumberCell } from "../data/editing";

const SUBSCRIPTS = "₀₁₂₃₄₅₆₇₈₉";

export function subscript(n: number): string {
  return [...String(n)].map((d) => SUBSCRIPTS[Number(d)] ?? d).join("");
}

export interface FactorBounds {
  lowText: string;
  highText: string;
  low: number | null;
  high: number | null;
  center: number | null;
  valid: boolean;
}

function parseNum(text: string): number | null {
  const parsed = parseNumberCell(text);
  return parsed.ok ? parsed.value : null;
}

/**
 * Reads the (-1, +1) limits for a DOE factor from:
 * 1. `factor.levelsText` ("low; high") if explicitly edited in Step 1,
 * 2. `design.factors` if a generated design already exists (e.g. opened .enzitag/.desvtag),
 * 3. min/max of observed factor values for custom/imported datasets.
 */
export function readFactorBounds(
  factor: FactorSpec,
  index: number,
  design: DesignSpec | null,
  rows: RowRecord[],
): FactorBounds {
  const parts = factor.levelsText
    .split(";")
    .map((p) => p.trim())
    .filter((p) => p !== "");
  let lowText = "";
  let highText = "";
  if (parts.length === 2) {
    lowText = parts[0] ?? "";
    highText = parts[1] ?? "";
  } else {
    const df = design?.factors.find((f) => f.id === factor.id);
    if (df) {
      lowText = String(df.low);
      highText = String(df.high);
    } else {
      const vals = rows
        .map((r) => parseNum(r.factors[index] ?? ""))
        .filter((v): v is number => v !== null);
      if (vals.length >= 2) {
        const min = Math.min(...vals);
        const max = Math.max(...vals);
        if (min < max) {
          lowText = String(min);
          highText = String(max);
        }
      }
    }
  }
  const low = parseNum(lowText);
  const high = parseNum(highText);
  const valid = low !== null && high !== null && low < high;
  return {
    lowText,
    highText,
    low,
    high,
    center: valid ? (low + high) / 2 : null,
    valid,
  };
}

export function encodeBoundsText(lowText: string, highText: string): string {
  if (lowText.trim() === "" && highText.trim() === "") return "";
  return `${lowText.trim()}; ${highText.trim()}`;
}

/** Formats real coordinates cleanly (max 2 decimals, stripping trailing .00 for integers). */
export function formatCoord(raw: string | number, decimals = 2): string {
  const num = typeof raw === "number" ? raw : parseNum(raw);
  if (num === null || !Number.isFinite(num)) return typeof raw === "string" ? raw : "";
  const rounded = Number(num.toFixed(decimals));
  if (Math.abs(rounded) < 1e-9) return "0";
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(decimals);
}

/** Converts a real factor coordinate to its coded (-1, 0, +1, ±α) display string. */
export function formatCodedCoord(raw: string, low: number | null, high: number | null): string {
  const val = parseNum(raw);
  if (val === null || low === null || high === null || high <= low) return raw;
  const center = (low + high) / 2;
  const half = (high - low) / 2;
  const coded = (val - center) / half;
  const rounded = Number(coded.toFixed(2));
  if (Math.abs(rounded) < 1e-9) return "0";
  if (Math.abs(rounded - 1) < 1e-6) return "+1";
  if (Math.abs(rounded + 1) < 1e-6) return "-1";
  return rounded > 0 ? `+${rounded.toFixed(2)}` : rounded.toFixed(2);
}

/** Returns true if a generated or custom DOE experiment should be analyzed as a 2nd-order surface. */
export function isSurfaceMode(design: DesignSpec | null, customSurface: boolean): boolean {
  if (design) {
    return design.kind.type === "centralComposite" || design.kind.type === "boxBehnken";
  }
  return customSurface;
}
