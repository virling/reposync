import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { git, run, workspace, write } from "./helpers.js";

const T = ".github/workflows/test.yml";
const R = ".github/workflows/release.yml";
const D = ".github/dependabot.yml";
const config = { source: "../src", repos: ["../a", "../b", "../c"], files: [T, R, D], ignore: { "../c": [R] } };
const repos = {
  src: { [T]: "test v2\n", [R]: "release v2\n", [D]: "dependabot\n" },
  a: { [T]: "test v2\n", [R]: "release v2\n", [D]: "dependabot\n" },
  b: { [T]: "test v1\n" },
  c: { [T]: "test v1\n", [R]: "release mine\n", [D]: "dependabot\n" },
};
const read = (root, repo, file) => fs.readFileSync(path.join(root, repo, file), "utf8");

test("apply copies missing and differing files, creates folders, and leaves them uncommitted", () => {
  const { root, cfg } = workspace(config, repos);
  const r = run(cfg, "apply");
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /\.\.\/a\n {2}ok {4}nothing to change\n/);
  assert.match(r.out, /\.\.\/b\n {2}ok {4}\.github\/workflows\/test\.yml: copied\n {2}ok {4}\.github\/workflows\/release\.yml: copied\n {2}ok {4}\.github\/dependabot\.yml: copied\n/);
  assert.match(r.out, /Copied 4 files into 2 repos\. Left uncommitted; review and commit them yourself$/m);
  assert.equal(read(root, "b", R), "release v2\n");
  assert.equal(read(root, "b", D), "dependabot\n");
  assert.equal(read(root, "c", T), "test v2\n");
  assert.equal(read(root, "c", R), "release mine\n");
  assert.equal(git(path.join(root, "b"), "rev-list", "--count", "HEAD"), "1");
  assert.equal(run(cfg, "check").code, 0);
});

test("apply --commit makes one commit per changed repo with only the synced files", () => {
  const { root, cfg } = workspace(config, repos);
  const b = path.join(root, "b");
  write(b, { "notes.txt": "staged, not synced\n" });
  git(b, "add", "notes.txt");
  const r = run(cfg, "apply", "--commit", "Sync shared workflows");
  assert.equal(r.code, 0, r.err);
  const hb = git(b, "rev-parse", "--short", "HEAD");
  const hc = git(path.join(root, "c"), "rev-parse", "--short", "HEAD");
  assert.match(r.out, new RegExp(`\\.\\.\\/b\\n(.*\\n){3} {2}ok {4}committed ${hb}\\n`));
  assert.match(r.out, new RegExp(`ok {4}committed ${hc}`));
  assert.match(r.out, /Copied 4 files into 2 repos, 2 commits, nothing pushed$/m);
  assert.equal(git(b, "log", "-1", "--format=%s"), "Sync shared workflows");
  assert.deepEqual(git(b, "show", "--name-only", "--format=", "HEAD").split("\n").sort(), [D, R, T]);
  assert.equal(git(b, "status", "--porcelain"), "A  notes.txt");
  assert.equal(git(path.join(root, "a"), "rev-list", "--count", "HEAD"), "1");
  assert.deepEqual(git(path.join(root, "c"), "show", "--name-only", "--format=", "HEAD").split("\n"), [T]);
});

test("apply refuses a repo whose target file has uncommitted changes and still syncs the others", () => {
  const { root, cfg } = workspace(config, repos);
  write(path.join(root, "b"), { [T]: "local edit\n" });
  const r = run(cfg, "apply", "--commit", "Sync");
  assert.equal(r.code, 1);
  assert.match(r.out, /\.\.\/b\n {2}fail {2}refused: uncommitted changes in \.github\/workflows\/test\.yml\n/);
  assert.match(r.out, /Copied 1 file into 1 repo, 1 commit, nothing pushed\. Refused 1 repo with uncommitted changes$/m);
  assert.equal(read(root, "b", T), "local edit\n");
  assert.equal(fs.existsSync(path.join(root, "b", R)), false);
  assert.equal(read(root, "c", T), "test v2\n");
});

test("apply ignores uncommitted changes in files it does not touch", () => {
  const { root, cfg } = workspace(config, repos);
  write(path.join(root, "c"), { [R]: "release mine, edited\n", "README.md": "edited\n" });
  const r = run(cfg, "apply");
  assert.equal(r.code, 0, r.err);
  assert.equal(read(root, "c", T), "test v2\n");
});
