import assert from "node:assert/strict";
import test from "node:test";
import { defaults, inputLimit } from "../../app/tools/edit/model.ts";
import { processEdit } from "../../app/tools/edit/process.ts";

// Locks the JSON formatter behaviour described on /en/tools/json-formatter.
const run = (source, action = "run", options = {}) =>
  processEdit({ id: "json-formatter", source, other: "", locale: "en", action, options: { ...defaults, ...options } });

test("format keeps key order, duplicate keys and number spelling; minify and validate", async () => {
  const source = '{"b":1.50,"a":1e3,"a":[true,null]}';
  assert.equal((await run(source)).result.output, '{\n  "b": 1.50,\n  "a": 1e3,\n  "a": [\n    true,\n    null\n  ]\n}');
  assert.equal((await run(source, "run", { indent: "4" })).result.output.split("\n")[1], '    "b": 1.50,');
  assert.equal((await run(source, "run", { indent: "tab" })).result.output.split("\n")[1], '\t"b": 1.50,');
  assert.equal((await run('{ "a" : [ 1, 2 ] }', "minify")).result.output, '{"a":[1,2]}');
  assert.deepEqual((await run(source, "validate")).result, { valid: true });
});

test("strict JSON: comments, trailing commas, single quotes and bare keys are errors with a position", async () => {
  for (const [source, offset] of [
    ['{"a":1,}', 7],
    ['{"a":1} // note', 8],
    ["{'a':1}", 1],
    ["{a:1}", 1],
    ['{"a":NaN}', 5],
  ]) {
    const reply = await run(source, "validate");
    assert.equal(reply.issue, "invalidJson", source);
    assert.equal(reply.offset, offset, source);
  }
});

test("tree view stops at 1,000 nodes; input over 1,000,000 characters is refused", async () => {
  const small = await run('{"a":{"b":[1,2]}}');
  assert.equal(small.result.tree.children[0].key, '"a"');
  assert.equal(small.result.treeTruncated, undefined);
  const big = await run(JSON.stringify(Array.from({ length: 1200 }, (_, i) => i)));
  assert.equal(big.result.treeTruncated, true);
  assert.equal(inputLimit, 1_000_000);
  assert.equal((await run(" ".repeat(inputLimit + 1))).issue, "tooLarge");
});
