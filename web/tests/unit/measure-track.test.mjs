import assert from "node:assert/strict";
import test from "node:test";
import { setSender, track } from "../../app/track.ts";
import { usage } from "../../app/tools/media/presets.ts";

const sent = [];
const spy = (event, params) => sent.push([event, params]);
const at = (pathname) => (globalThis.location = { pathname });

test("nothing is sent before consent connects a sender", () => {
  at("/en/tools/percent");
  sent.length = 0;
  for (const event of ["tool_use", "tool_success", "download", "copy"])
    track(event, { tool: "percent", count: 1 });
  assert.deepEqual(sent, []);
  assert.equal(globalThis.dataLayer, undefined);
});

test("after consent only allowlisted fields leave, and nothing after withdrawal", () => {
  at("/en/tools/image-compressor");
  sent.length = 0;
  setSender(spy);
  track("download", {
    tool: "image-compressor",
    format: "webp",
    from: "png",
    count: 2,
    size: "1-10MB",
    fileName: "passport scan.png",
    text: "my secret note",
    password: "hunter2",
    url: "https://example.com/private",
  });
  track("copy", { tool: "image-compressor", format: "My File.PNG" });
  track("tool_success", { tool: "not-a-tool" });
  track("page_view", { tool: "image-compressor" });
  assert.deepEqual(sent, [
    [
      "download",
      {
        tool: "image-compressor",
        format: "webp",
        from: "png",
        count: 2,
        size: "1-10MB",
      },
    ],
    ["copy", { tool: "image-compressor" }],
  ]);
  setSender(null);
  track("copy", { tool: "image-compressor" });
  assert.equal(sent.length, 2);
});

test("variant comes from the URL; callers cannot set it", () => {
  sent.length = 0;
  setSender(spy);
  at("/en/tools/image-compressor/target-size");
  track("tool_use", { tool: "image-compressor" });
  at("/en/tools/image-compressor");
  track("tool_use", { tool: "image-compressor", variant: "made-up" });
  at("/en/tools/image-compressor/target-size");
  track("tool_use", { tool: "image-resize" });
  setSender(null);
  assert.deepEqual(sent, [
    ["tool_use", { tool: "image-compressor", variant: "target-size" }],
    ["tool_use", { tool: "image-compressor" }],
    ["tool_use", { tool: "image-resize" }],
  ]);
});

test("numbers cannot pass as formats, counts are ranges and unknown variants are dropped", () => {
  sent.length = 0;
  setSender(spy);
  at("/en/tools/percent");
  track("tool_success", {
    tool: "percent",
    format: "4250",
    from: "1999",
    count: 4250,
  });
  const counts = [0, 1, 2, 5, 6, 20, 21, 100, 101, 4250].map((count) => {
    track("copy", { tool: "percent", count });
    return sent.pop()[1].count;
  });
  assert.deepEqual(counts, [0, 1, 2, 2, 6, 6, 21, 21, 101, 101]);
  for (const count of [-1, 1.5, NaN]) track("copy", { tool: "percent", count });
  at("/en/tools/percent/john-smith-salary-8800-per-month");
  track("tool_use", { tool: "percent" });
  at("/de/tools/percent/percent-off");
  track("tool_use", { tool: "percent" });
  setSender(null);
  assert.deepEqual(sent, [
    ["tool_success", { tool: "percent", count: 101 }],
    ["copy", { tool: "percent" }],
    ["copy", { tool: "percent" }],
    ["copy", { tool: "percent" }],
    ["tool_use", { tool: "percent" }],
    // The manifest has percent/percent-off; the language is not part of the check.
    ["tool_use", { tool: "percent", variant: "percent-off" }],
  ]);
});

test("the fields the image, QR and office tools pass today still go out", () => {
  sent.length = 0;
  setSender(spy);
  at("/en/tools/image-compressor/target-size");
  // image-transform.tsx: usage() on run, then the download with a zip or an extension.
  const props = usage(
    "image-compressor",
    [{ size: 2_000_000, type: "image/png" }],
    "image/webp",
  );
  track("tool_use", props);
  track("tool_success", { ...props, count: 1 });
  track("download", { tool: "image-compressor", format: "zip", count: 3 });
  // image-utility.tsx: the QR generator.
  at("/en/tools/qr-generator");
  track("tool_use", { tool: "qr-generator", format: "png" });
  track("download", { tool: "qr-generator", format: "png", count: 1 });
  // office/index.tsx: every format and from value it can pass.
  at("/en/tools/excel-csv/csv-to-excel");
  track("tool_use", {
    tool: "excel-csv",
    format: "xlsx",
    from: "csv",
    count: 1,
    size: "<100KB",
  });
  at("/en/tools/pdf-image");
  for (const [tool, format, from] of [
    ["excel-csv", "csv", "xlsx"],
    ["csv-json", "json", "csv"],
    ["csv-json", "csv", "json"],
    ["docx", "txt", "docx"],
    ["docx", "html", "docx"],
    ["pdf-image", "png", "pdf"],
    ["pdf-image", "jpg", "pdf"],
    ["image-pdf", "pdf", "image"],
    ["pdf-merge", "pdf", "pdf"],
  ])
    track("download", { tool, format, from, count: 2, size: "1-10MB" });
  setSender(null);
  assert.deepEqual(sent.slice(0, 6), [
    [
      "tool_use",
      {
        tool: "image-compressor",
        variant: "target-size",
        format: "webp",
        from: "png",
        count: 1,
        size: "1-10MB",
      },
    ],
    [
      "tool_success",
      {
        tool: "image-compressor",
        variant: "target-size",
        format: "webp",
        from: "png",
        count: 1,
        size: "1-10MB",
      },
    ],
    [
      "download",
      {
        tool: "image-compressor",
        variant: "target-size",
        format: "zip",
        count: 2,
      },
    ],
    ["tool_use", { tool: "qr-generator", format: "png" }],
    ["download", { tool: "qr-generator", format: "png", count: 1 }],
    [
      "tool_use",
      {
        tool: "excel-csv",
        variant: "csv-to-excel",
        format: "xlsx",
        from: "csv",
        count: 1,
        size: "<100KB",
      },
    ],
  ]);
  for (const [, params] of sent.slice(6)) {
    assert.ok(params.format && params.from, JSON.stringify(params));
    assert.equal(params.count, 2);
  }
  assert.equal(sent.length, 15);
});
