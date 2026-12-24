export type ProblemCode = 'invalid' | 'range' | 'zero' | 'options' | 'secure' | 'decryptError' | 'tooLong';

export class ToolProblem extends Error {
  readonly code: ProblemCode;

  constructor(code: ProblemCode) {
    super(code);
    this.code = code;
  }
}

export function fail(code: ProblemCode = 'invalid'): never {
  throw new ToolProblem(code);
}

export function finite(value: number): number {
  if (!Number.isFinite(value)) fail('range');
  return value;
}

export function decimal(value: string): number {
  const input = value.trim();
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(input)) fail();
  return finite(Number(input));
}

export function integer(value: string, min = Number.MIN_SAFE_INTEGER, max = Number.MAX_SAFE_INTEGER): number {
  if (!/^[+-]?\d+$/.test(value.trim())) fail();
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < min || number > max) fail('range');
  return number;
}

export function displayNumber(value: number): string {
  return String(Number(finite(value).toPrecision(15)));
}

export const unitGroups = {
  length: { mm: 0.001, cm: 0.01, m: 1, km: 1000, in: 0.0254, ft: 0.3048, yd: 0.9144, mi: 1609.344, nmi: 1852 },
  area: { 'mm²': 1e-6, 'cm²': 1e-4, 'm²': 1, 'km²': 1e6, ha: 10000, 'in²': 0.00064516, 'ft²': 0.09290304, 'yd²': 0.83612736, ac: 4046.8564224, 'mi²': 2589988.110336 },
  mass: { mg: 0.000001, g: 0.001, kg: 1, t: 1000, oz: 0.028349523125, lb: 0.45359237, st: 6.35029318 },
  temperature: { '°C': 0, '°F': 0, K: 0 },
  volume: { mL: 0.001, L: 1, 'cm³': 0.001, 'm³': 1000, 'fl oz (US)': 0.0295735295625, 'cup (US)': 0.2365882365, 'qt (US)': 0.946352946, 'gal (US)': 3.785411784, 'gal (UK)': 4.54609 },
  speed: { 'm/s': 1, 'km/h': 1 / 3.6, mph: 0.44704, 'ft/s': 0.3048, kn: 1852 / 3600 },
  duration: { ms: 0.001, s: 1, min: 60, h: 3600, d: 86400, wk: 604800 },
  pressure: { Pa: 1, kPa: 1000, MPa: 1e6, hPa: 100, bar: 1e5, atm: 101325, psi: 6894.757293168361, Torr: 101325 / 760 },
  energy: { J: 1, kJ: 1000, cal: 4.184, kcal: 4184, Wh: 3600, kWh: 3600000, 'BTU (IT)': 1055.05585262 },
  angle: { '°': Math.PI / 180, rad: 1, gon: Math.PI / 200, rev: Math.PI * 2 },
} as const;

export type UnitGroup = keyof typeof unitGroups;
export const storageUnits: Readonly<Record<string, number>> = {
  bit: 0.125, B: 1, kB: 1000, MB: 1e6, GB: 1e9, TB: 1e12, PB: 1e15,
  KiB: 1024, MiB: 1024 ** 2, GiB: 1024 ** 3, TiB: 1024 ** 4, PiB: 1024 ** 5,
};

export function convertUnit(group: UnitGroup | 'storage', from: string, to: string, value: number): number {
  const units: Readonly<Record<string, number>> = group === 'storage' ? storageUnits : unitGroups[group];
  if (!units || !Object.hasOwn(units, from) || !Object.hasOwn(units, to)) fail();
  if (group === 'temperature') {
    if (value < (from === 'K' ? 0 : from === '°F' ? -459.67 : -273.15)) fail('range');
    if (from === to) return value;
    const c = from === 'K' ? value - 273.15 : from === '°F' ? (value - 32) * (5 / 9) : value;
    return to === 'K' ? Math.max(0, c + 273.15) : to === '°F' ? c * (9 / 5) + 32 : c;
  }
  return value * (units[from] / units[to]);
}

export function parseBase(value: string, base: number): bigint {
  const input = value.trim().toLowerCase();
  if (input.length > 4096) fail('tooLong');
  if (base < 2 || base > 36 || !Number.isInteger(base)) fail();
  const prefix = ({ 2: '0b', 8: '0o', 16: '0x' } as Record<number, string>)[base];
  let digits = input.replace(/^[+-]/, '');
  if (prefix && digits.startsWith(prefix)) digits = digits.slice(2);
  if (!/^[0-9a-z]+(?:_[0-9a-z]+)*$/.test(digits)) fail();
  let result = 0n;
  for (const char of digits.replaceAll('_', '')) {
    const digit = parseInt(char, 36);
    if (digit >= base) fail();
    result = result * BigInt(base) + BigInt(digit);
  }
  return input.startsWith('-') ? -result : result;
}

export const DAY = 86_400_000;

export function calendarDate(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) fail();
  const result = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(result.getTime()) || result.toISOString().slice(0, 10) !== value) fail();
  return result;
}

export function workdaysBetween(start: Date, end: Date): number {
  const days = (end.getTime() - start.getTime()) / DAY;
  const direction = days < 0 ? -1 : 1;
  const distance = Math.abs(days);
  let workdays = Math.floor(distance / 7) * 5;
  for (let offset = 1; offset <= distance % 7; offset++) {
    const weekday = (start.getUTCDay() + direction * offset + 7) % 7;
    if (weekday >= 1 && weekday <= 5) workdays++;
  }
  return workdays === 0 ? 0 : workdays * direction;
}

export function shiftDate(value: string, amount: number, period: 'days' | 'weeks' | 'months' | 'years'): string {
  const date = calendarDate(value);
  if (period === 'days' || period === 'weeks') {
    date.setUTCDate(date.getUTCDate() + amount * (period === 'weeks' ? 7 : 1));
  } else {
    const day = date.getUTCDate();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() + amount * (period === 'years' ? 12 : 1) + 1, 0);
    date.setUTCDate(Math.min(day, date.getUTCDate()));
  }
  if (!Number.isFinite(date.getTime()) || date.getUTCFullYear() < 1 || date.getUTCFullYear() > 9999) fail('range');
  return date.toISOString().slice(0, 10);
}

export function timestampDate(value: string, unit: 's' | 'ms' | 'auto'): Date {
  const numeric = decimal(value);
  const seconds = unit === 's' || (unit === 'auto' && Math.abs(numeric) < 1e11);
  const [mantissa, exponent = '0'] = value.trim().toLowerCase().split('e');
  const milliseconds = seconds ? Number(`${mantissa}e${Number(exponent) + 3}`) : numeric;
  const result = new Date(milliseconds);
  if (!Number.isFinite(result.getTime())) fail('range');
  return result;
}

export function dateTime(value: string, zone: 'local' | 'utc'): Date {
  const parts = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/.exec(value);
  if (!parts) fail();
  calendarDate(parts[1]);
  const [, , hh, mm, ss = '0', ms = '0'] = parts;
  const [hours, minutes, seconds, millis] = [Number(hh), Number(mm), Number(ss), Number(ms.padEnd(3, '0'))];
  if (hours > 23 || minutes > 59 || seconds > 59) fail();
  const date = new Date(zone === 'utc' ? `${value}Z` : value);
  if (!Number.isFinite(date.getTime())) fail();
  if (zone === 'local' && (date.getHours() !== hours || date.getMinutes() !== minutes || date.getSeconds() !== seconds || date.getMilliseconds() !== millis)) fail();
  return date;
}

export function percentage(mode: 'of' | 'ratio' | 'change' | 'increase' | 'decrease', a: number, b: number): number {
  if (mode === 'of') return (a / 100) * b;
  if (mode === 'ratio') return b === 0 ? fail('zero') : (a / b) * 100;
  if (mode === 'change') return a === 0 ? fail('zero') : ((b - a) / Math.abs(a)) * 100;
  return a * (1 + (mode === 'decrease' ? -b : b) / 100);
}

export function browserCrypto(): Crypto {
  if (!globalThis.crypto?.getRandomValues) fail('secure');
  return globalThis.crypto;
}

const RANDOM_SPACE = 1n << 64n;

export function randomBelow(limit: bigint): bigint {
  if (limit <= 0n || limit > RANDOM_SPACE) fail('range');
  if (limit === 1n) return 0n;
  const boundary = RANDOM_SPACE - (RANDOM_SPACE % limit);
  const words = new Uint32Array(2);
  for (;;) {
    browserCrypto().getRandomValues(words);
    const value = (BigInt(words[0]) << 32n) | BigInt(words[1]);
    if (value < boundary) return value % limit;
  }
}

export function randomIntegers(min: number, max: number, count: number, unique: boolean): string[] {
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || !Number.isInteger(count) || count < 1 || count > 1000 || min > max) fail('range');
  const lower = BigInt(min);
  let remaining = BigInt(max) - lower + 1n;
  if (unique && BigInt(count) > remaining) fail('range');
  const swaps = new Map<bigint, bigint>();
  return Array.from({ length: count }, () => {
    const index = randomBelow(remaining);
    const value = swaps.get(index) ?? index;
    if (unique) {
      // Run Fisher–Yates on a sparse virtual array, even for very large ranges.
      remaining--;
      swaps.set(index, swaps.get(remaining) ?? remaining);
      swaps.delete(remaining);
    }
    return String(lower + value);
  });
}

export const passwordAlphabets = {
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lower: 'abcdefghijklmnopqrstuvwxyz',
  digits: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{}:;,.?',
};

const ambiguousCharacters = /[0O1Il|]/g;

export function passwordEntropy(length: number, groups: string[], omitAmbiguous: boolean): number {
  const sizes = groups.map((group) => (omitAmbiguous ? group.replace(ambiguousCharacters, '') : group).length);
  const total = sizes.reduce((sum, size) => sum + size, 0);
  // Inclusion-exclusion gives the fraction of candidates containing all selected groups.
  let fraction = 1;
  for (let subset = 1; subset < 1 << sizes.length; subset++) {
    let excluded = 0;
    let selected = 0;
    sizes.forEach((size, index) => {
      if (subset & (1 << index)) {
        excluded += size;
        selected++;
      }
    });
    fraction += (selected % 2 ? -1 : 1) * (1 - excluded / total) ** length;
  }
  return length * Math.log2(total) + Math.log2(fraction);
}

export function passwords(length: number, count: number, groups: string[], omitAmbiguous: boolean): string[] {
  if (!groups.length) fail('options');
  if (!Number.isInteger(length) || !Number.isInteger(count) || length < groups.length || length > 256 || count < 1 || count > 100) fail('range');
  const filtered = groups.map((group) => omitAmbiguous ? group.replace(ambiguousCharacters, '') : group);
  if (filtered.some((group) => !group.length)) fail('options');
  const chars = filtered.join('');
  const limit = BigInt(chars.length);
  return Array.from({ length: count }, () => {
    // Reject entire candidates to keep the distribution uniform under the group constraint.
    for (;;) {
      const candidate = Array.from({ length }, () => chars[Number(randomBelow(limit))]).join('');
      if (filtered.every((group) => [...candidate].some((char) => group.includes(char)))) return candidate;
    }
  });
}
