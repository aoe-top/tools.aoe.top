import assert from "node:assert/strict";
import test from "node:test";
import { related, relatedTo } from "../../app/related.ts";
import { clean, sizeBucket, track } from "../../app/track.ts";
import { categoryOf, groups, ids } from "../../app/registry.ts";

test("related tools keep the category default and follow the table when it has a row", () => {
  // Use a tool without a row, then restore the real table afterwards.
  const id = ids.find((k) => !related[k]);
  const group = groups[categoryOf(id)];
  assert.deepEqual(relatedTo(id), group.filter((k) => k !== id).slice(0, 5));
  const other = group.find((k) => k !== id);
  try {
    related[id] = [other, "nope", id, "pdf-merge", other];
    assert.deepEqual(relatedTo(id), [other, "pdf-merge"]);
    related[id] = ["nope"];
    assert.deepEqual(relatedTo(id), group.filter((k) => k !== id).slice(0, 5));
  } finally {
    delete related[id];
  }
});

test("track keeps only coarse fields and never user content", () => {
  assert.equal(sizeBucket(0), "<100KB");
  assert.equal(sizeBucket(100 * 1024), "100KB-1MB");
  assert.equal(sizeBucket(10 * 1024 * 1024 - 1), "1-10MB");
  assert.equal(sizeBucket(60 * 1024 * 1024), ">50MB");
  assert.deepEqual(
    clean({
      tool: "image-compressor",
      variant: "to-100kb",
      format: "webp",
      from: "png",
      count: 3,
      size: "1-10MB",
      fileName: "passport.png",
      text: "secret",
    }),
    {
      tool: "image-compressor",
      variant: "to-100kb",
      format: "webp",
      from: "png",
      count: 2, // 2–5 is sent as its lower bound
      size: "1-10MB",
    },
  );
  assert.deepEqual(
    clean({ tool: "hash", format: "../etc/passwd", count: 1.5, size: "2MB" }),
    { tool: "hash" },
  );
  assert.equal(clean({ tool: "not-a-tool" }), null);
  assert.doesNotThrow(() => track("copy", { tool: "password" }));
});
