import { spawnSync } from "node:child_process";
const base = process.env.BASE_URL || "http://127.0.0.1:8080";
const options = {
  ...process.env,
  BASE_URL: base,
  EDIT_BROWSER_URL: base,
  LOCAL_TEST_URL: base,
  OFFICE_TEST_URL: base,
  IMAGE_BROWSER_URL: base,
};
const tests = [
  "site.browser",
  "edit.browser",
  "local-browser.test",
  "files.integration",
  "image.browser",
  "office.browser.test",
];
const result = spawnSync(
  process.execPath,
  ["--test", "--test-concurrency=3", ...tests.map((n) => `tests/${n}.mjs`)],
  { stdio: "inherit", env: options },
);
process.exitCode = result.status ?? 1;
