import assert from "node:assert/strict";
import test from "node:test";
import { related, relatedTo } from "../../app/related.ts";
import { clean, sizeBucket, track } from "../../app/track.ts";
import { groups } from "../../app/registry.ts";

test("related tools keep the category default and follow the table when it has a row", () => {
  assert.deepEqual(
    relatedTo("pdf-merge"),
    groups.office.filter((k) => k !== "pdf-merge").slice(0, 5),
  );
  related["pdf-merge"] = [
    "pdf-split",
    "nope",
    "pdf-merge",
    "image-pdf",
    "pdf-split",
  ];
  assert.deepEqual(relatedTo("pdf-merge"), ["pdf-split", "image-pdf"]);
  related["pdf-split"] = ["nope"];
  assert.deepEqual(
    relatedTo("pdf-split"),
    groups.office.filter((k) => k !== "pdf-split").slice(0, 5),
  );
  delete related["pdf-merge"];
  delete related["pdf-split"];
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
      count: 3,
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
