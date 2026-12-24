// "Compress to a target file size": pure search logic with no DOM access, so unit tests can drive it
// with fake encoders. Keep this file free of runtime imports; Node's test runner loads it directly.

export type Dimensions = { width: number; height: number };
export type Encode<T extends { size: number }> = (quality: number, size: Dimensions) => Promise<T>;
export type TargetLimits = {
  /** Lowest quality (0-100) tried before the image is scaled down. */
  minQuality: number;
  /** Highest quality (0-100) tried. */
  maxQuality: number;
  /** Scaling never takes the shorter side below this many pixels (or below the source, if smaller). */
  minSide: number;
  /** How many times the image may be scaled down. */
  maxSteps: number;
};
export type TargetFit<T> = { bytes: number; quality: number; size: Dimensions; resized: boolean;
  /** The source was already within the target before compressing. */
  alreadyUnder: boolean; attempts: number } & (
  | { reached: true; output: T }
  /** bytes, quality and size describe the smallest attempt. No output is offered. */
  | { reached: false }
);

export type SizeMode = "quality" | "target";
export const targetUnits = { KB: 1000, MB: 1_000_000 } as const;
export type TargetUnit = keyof typeof targetUnits;
export const targetPresets: readonly (readonly [number, TargetUnit])[] = [
  [50, "KB"], [100, "KB"], [200, "KB"], [500, "KB"], [1, "MB"],
];
export const targetLimits: TargetLimits = { minQuality: 10, maxQuality: 100, minSide: 32, maxSteps: 10 };

const invalid = () => new RangeError("invalidTarget");
const decimal = /^(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i;
const unitDigits: Record<TargetUnit, number> = { KB: 3, MB: 6 };

/** Converts a typed size to whole bytes with decimal units (1 KB = 1,000 bytes), cutting off any partial byte. */
export function targetBytes(value: string | number | null | undefined, unit: TargetUnit): number {
  // Work on the decimal digits, not on floats: 4.35 * 1000 is 4349.999…, and rounding that up could raise the limit.
  const match = decimal.exec(typeof value === "number" ? String(value) : typeof value === "string" ? value.trim() : "");
  if (!match || !(match[1] || match[2]) || !Object.hasOwn(targetUnits, unit)) throw invalid();
  const fraction = match[2] ?? "";
  const digits = (match[1] + fraction).replace(/^0+/, "");
  const shift = Number(match[3] ?? 0) + unitDigits[unit] - fraction.length;
  if (!digits || digits.length + shift > 16) throw invalid();
  const bytes = Number(shift >= 0 ? digits + "0".repeat(shift) : digits.slice(0, Math.max(0, digits.length + shift)) || "0");
  if (!Number.isSafeInteger(bytes) || bytes < 1) throw invalid();
  return bytes;
}

type Attempt<T> = { output: T; bytes: number; quality: number; size: Dimensions };

function checkLimits(limits: TargetLimits) {
  const { minQuality, maxQuality, minSide, maxSteps } = limits;
  const quality = (value: number) => Number.isInteger(value) && value >= 0 && value <= 100;
  if (!quality(minQuality) || !quality(maxQuality) || minQuality > maxQuality
    || !Number.isInteger(minSide) || minSide < 1 || !Number.isInteger(maxSteps) || maxSteps < 0) {
    throw new RangeError("invalidLimits");
  }
}

/**
 * Finds the highest quality whose encoded size is at most `target` bytes. When even `minQuality` is too
 * large, the image is scaled down in proportional steps and searched again. Every returned output is an
 * object the encoder produced, and its own `size` is checked against the target last, so a size that does
 * not fall steadily with quality can make the search miss a better quality, but never exceed the target.
 */
export async function fitToTarget<T extends { size: number }>({ encode, target, size, sourceBytes, limits, signal }: {
  encode: Encode<T>; target: number; size: Dimensions; sourceBytes?: number; limits?: Partial<TargetLimits>;
  signal?: AbortSignal;
}): Promise<TargetFit<T>> {
  if (!Number.isSafeInteger(target) || target < 1) throw invalid();
  if (![size.width, size.height].every((side) => Number.isSafeInteger(side) && side >= 1)) throw new RangeError("invalidSize");
  const bounds = { ...targetLimits, ...limits };
  checkLimits(bounds);
  const { minQuality: min, maxQuality: max } = bounds;
  const cache = new Map<string, Attempt<T>>();
  let smallest: Attempt<T> | undefined;
  let attempts = 0;

  async function attempt(quality: number, at: Dimensions) {
    const key = `${at.width}x${at.height}@${quality}`;
    const cached = cache.get(key);
    if (cached) return cached;
    signal?.throwIfAborted();
    const output = await encode(quality, at);
    signal?.throwIfAborted();
    const bytes = output?.size;
    if (!Number.isSafeInteger(bytes) || bytes < 0) throw new TypeError("The encoder returned no size.");
    attempts++;
    const result = { output, bytes, quality, size: at };
    cache.set(key, result);
    if (!smallest || bytes < smallest.bytes) smallest = result;
    return result;
  }

  // Best fit at one size: the highest quality found within budget, or undefined when minQuality is too large.
  async function atSize(at: Dimensions, budget: number, topFirst: boolean) {
    let top: Attempt<T> | undefined;
    if (topFirst) {
      top = await attempt(max, at);
      if (top.bytes <= budget) return top;
    }
    const floor = top && min === max ? top : await attempt(min, at);
    if (floor.bytes > budget) return { floor };
    if (!top && min < max) {
      top = await attempt(max, at);
      if (top.bytes <= budget) return top;
    }
    let low = floor;
    let high = max;
    while (high - low.quality > 1) {
      const middle = await attempt(Math.floor((low.quality + high) / 2), at);
      if (middle.bytes <= budget) low = middle;
      else high = middle.quality;
    }
    return low;
  }

  async function search(budget: number, steps: number) {
    // Shrinking stops once the shorter side reaches minSide; a source already that small is never scaled.
    const floorScale = Math.min(1, bounds.minSide / Math.min(size.width, size.height));
    let scale = 1;
    let at = size;
    for (let step = 0; ; step++) {
      const found = await atSize(at, budget, step === 0);
      if (!("floor" in found)) return found;
      if (step >= steps || scale <= floorScale) return undefined;
      // Bytes roughly follow the pixel count: aim a little under sqrt(budget / bytes) per side,
      // moving at least 10% and at most 80% per step.
      const factor = Math.min(0.9, Math.max(0.2, Math.sqrt(budget / Math.max(1, found.floor.bytes)) * 0.95));
      scale = Math.max(floorScale, scale * factor);
      const next = { width: Math.max(1, Math.round(size.width * scale)), height: Math.max(1, Math.round(size.height * scale)) };
      if (next.width === at.width && next.height === at.height) return undefined;
      at = next;
    }
  }

  const alreadyUnder = sourceBytes !== undefined && sourceBytes <= target;
  // A source that already fits should not grow or shrink: first look for a full-size result no larger than
  // the source. Only if this format cannot manage that does the plain target search run.
  const best = (alreadyUnder ? await search(sourceBytes, 0) : undefined) ?? await search(target, bounds.maxSteps);
  const resized = (at: Dimensions) => at.width !== size.width || at.height !== size.height;
  // Final check on the object that will be delivered, not on the search's bookkeeping.
  if (best && best.output.size <= target) {
    return { reached: true, output: best.output, bytes: best.output.size, quality: best.quality, size: best.size,
      resized: resized(best.size), alreadyUnder, attempts };
  }
  const low = best ?? smallest!;
  return { reached: false, bytes: low.bytes, quality: low.quality, size: low.size, resized: resized(low.size),
    alreadyUnder, attempts };
}
