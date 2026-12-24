import assert from "node:assert/strict";
import test from "node:test";
import { setSender, track } from "../../app/track.ts";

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
