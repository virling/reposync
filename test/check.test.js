import assert from "node:assert/strict";
import { test } from "node:test";
import { run, workspace } from "./helpers.js";

const T = ".github/workflows/test.yml";
const R = ".github/workflows/release.yml";
const D = ".github/dependabot.yml";
const config = { source: "../src", repos: ["../a", "../b"], files: [T, R, D], ignore: { "../b/": [R] } };
const repos = {
  src: { [T]: "name: test\non: push\n", [R]: "name: release\n", [D]: "version: 2\n" },
  a: { [T]: "name: test\non: push\n", [R]: "name: release\n", [D]: "version: 2\n" },
  b: { [T]: "name: test\non: pull_request\n", [R]: "name: mine\n" },
};

test("check reports same, differs with a diff, missing and ignored, and exits 1", () => {
  const { cfg } = workspace(config, repos);
  const r = run(cfg, "check");
  assert.equal(r.code, 1, r.err);
  assert.match(r.out, /^source \.\.\/src\n\n\.\.\/a\n {2}ok {4}\.github\/workflows\/test\.yml: same\n/);
  assert.match(r.out, /\.\.\/b\n {2}fail {2}\.github\/workflows\/test\.yml: differs\n/);
  assert.match(r.out, /\n {8}--- \.\.\/b\/\.github\/workflows\/test\.yml\n {8}\+\+\+ \.\.\/src\/\.github\/workflows\/test\.yml\n/);
  assert.doesNotMatch(r.out, /diff --git|index [0-9a-f]/);
  assert.match(r.out, /\n {8}-on: pull_request\n {8}\+on: push\n/);
  assert.match(r.out, /ok {4}\.github\/workflows\/release\.yml: ignored/);
  assert.match(r.out, /fail {2}\.github\/dependabot\.yml: missing/);
  assert.match(r.out, /\n3 same, 1 differs, 1 missing, 1 ignored$/m);
  assert.doesNotMatch(r.out, /\x1b\[/);
});

test("check exits 0 when everything is the same or ignored", () => {
  const { cfg } = workspace({ ...config, repos: ["../a"], ignore: { "../a": [D] } }, repos);
  const r = run(cfg, "check");
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /2 same, 0 differs, 0 missing, 1 ignored/);
});

test("check --json prints every result", () => {
  const { cfg } = workspace(config, repos);
  const r = run(cfg, "check", "--json");
  assert.equal(r.code, 1);
  const c = JSON.parse(r.out);
  assert.equal(c.ok, false);
  assert.equal(c.source, "../src");
  assert.deepEqual(c.results.map((x) => `${x.repo} ${x.file} ${x.status}`), [
    `../a ${T} same`, `../a ${R} same`, `../a ${D} same`,
    `../b ${T} differs`, `../b ${R} ignored`, `../b ${D} missing`,
  ]);
  assert.match(c.results[3].diff, /^--- \.\.\/b\/\.github\/workflows\/test\.yml\n\+\+\+ \.\.\/src\/\.github\/workflows\/test\.yml\n@@ /);
  assert.equal(c.results[0].diff, undefined);
});
