import type { Preset } from '../../content/types.ts';
import { unitGroups } from './core.ts';
import type { UnitGroup } from './core.ts';

// Variant-page presets of the calculate tools (rows in content/calc.ts). A preset only sets the
// first value shown; unknown keys and invalid values are ignored and the user can change anything.
//   percent: mode = "of" | "ratio" | "change" | "increase" | "decrease"
//   date:    mode = "dateDifference" | "dateShift"; period = "days" | "weeks" | "months" | "years"
//   units:   category = a unitGroups key; from, to = two different unit labels of that category,
//            e.g. "°F" and "°C"; value = a finite number for the input field

/** The preset value when it is one of the allowed strings. */
export function choose<T extends string>(value: unknown, allowed: readonly T[]): T | undefined {
  return allowed.find((item) => item === value);
}

export function unitPreset(preset: Preset | undefined) {
  const category = choose(preset?.category, Object.keys(unitGroups) as UnitGroup[]);
  if (!category) return undefined;
  const units = Object.keys(unitGroups[category]);
  const from = choose(preset?.from, units);
  const to = choose(preset?.to, units);
  const value = preset?.value;
  return {
    category,
    pair: from && to && from !== to ? [from, to] as const : undefined,
    value: typeof value === 'number' && Number.isFinite(value) ? String(value) : undefined,
  };
}
