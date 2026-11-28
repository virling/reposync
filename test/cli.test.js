import assert from "node:assert/strict";
import os from "node:os";
import { test } from "node:test";
import { run } from "./helpers.js";

const cwd = os.tmpdir();

test("--help prints usage and exits 0", () => {
  const r = run(cwd, "--help");
  assert.equal(r.code, 0);
  assert.match(r.out, /reposync check \[--json\]/);
  assert.match(r.out, /reposync apply \[--commit <message>\]/);
});

for (const [args, message] of [
  [["check", "--nope"], /Unknown option '--nope'/],
  [["frobnicate"], /unknown command: frobnicate/],
  [[], /missing command/],
  [["check", "extra"], /unexpected argument: extra/],
  [["apply", "--commit"], /argument missing/],
  [["apply", "--commit", " "], /--commit needs a message/],
  [["check", "--commit", "x"], /--commit only works with apply/],
  [["apply", "--json"], /--json only works with check/],
]) {
  test(`${args.join(" ") || "no arguments"} exits 2 with usage`, () => {
    const r = run(cwd, ...args);
    assert.equal(r.code, 2);
    assert.match(r.err, message);
    assert.match(r.err, /reposync check \[--json\]/);
  });
}
