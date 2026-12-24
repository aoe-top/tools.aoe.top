// Variant-page presets and usage-event fields for the image tools. Node's test runner imports this
// file directly, so relative imports end in .ts and only types come from DOM modules.
import type { Preset } from "../../content/types.ts";
import { sizeBucket, type TrackProps } from "../../track.ts";
import type { ImageFormat } from "./canvas.ts";
import { targetBytes, targetUnits, type SizeMode, type TargetUnit } from "./target-size.ts";

/**
 * Preset keys the image tools read (rows in content/media.ts). Unknown keys and invalid values are
 * ignored, and the user can still change every setting.
 * - format: "image/jpeg" | "image/png" | "image/webp" (image-converter, image-compressor, image-resize)
 * - sizeMode: "quality" | "target" (image-compressor; "target" needs a JPEG or WebP format)
 * - targetValue: a number or decimal string, read with targetUnit: "KB" | "MB" (image-compressor)
 */
export type TransformPreset = { format?: ImageFormat; sizeMode?: SizeMode; targetValue?: string; targetUnit?: TargetUnit };

const formats: readonly string[] = ["image/jpeg", "image/png", "image/webp"];
const transforms = ["image-converter", "image-compressor", "image-resize"];

export function transformPreset(id: string, preset?: Preset): TransformPreset {
  if (!preset || !transforms.includes(id)) return {};
  const out: TransformPreset = {};
  if (typeof preset.format === "string" && formats.includes(preset.format)) out.format = preset.format as ImageFormat;
  if (id !== "image-compressor") return out;
  const unit = typeof preset.targetUnit === "string" && Object.hasOwn(targetUnits, preset.targetUnit)
    ? preset.targetUnit as TargetUnit : undefined;
  // targetValue and targetUnit apply as a pair: an invalid value drops both.
  if (Object.hasOwn(preset, "targetValue")) {
    const value = typeof preset.targetValue === "boolean" ? "" : String(preset.targetValue).trim();
    try {
      targetBytes(value, unit ?? "KB");
      out.targetValue = value;
      if (unit) out.targetUnit = unit;
    } catch {
      // Treated as no size preset.
    }
  } else if (unit) {
    out.targetUnit = unit;
  }
  if (preset.sizeMode === "quality") out.sizeMode = "quality";
  if (preset.sizeMode === "target" && out.format !== "image/png") out.sizeMode = "target";
  return out;
}

const extensions: Readonly<Record<string, string>> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
/** Short format id for track(), or undefined for anything that is not JPEG, PNG or WebP. */
export const extension = (type: string) => Object.hasOwn(extensions, type) ? extensions[type] : undefined;

/**
 * Coarse usage fields for track(): output and input format, file count and a size bucket.
 * Never file names, contents or pixels. `format` "original" means each file keeps its own format.
 */
export function usage(tool: string, files: readonly { size: number; type: string }[], format: string): TrackProps {
  const inputs = [...new Set(files.map((file) => extension(file.type)))];
  const from = inputs.length === 1 ? inputs[0] : undefined;
  const props: TrackProps = { tool, count: files.length, size: sizeBucket(files.reduce((sum, file) => sum + file.size, 0)) };
  const output = format === "original" ? from : extension(format);
  if (output) props.format = output;
  if (from) props.from = from;
  return props;
}
