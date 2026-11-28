import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { run, workspace } from "./helpers.js";

const T = ".github/workflows/test.yml";
const base = { source: "../src", repos: ["../a"], files: [T] };

function fails(config, pattern, repos = { src: { [T]: "x\n" }, a: {} }) {
  const { cfg } = workspace(config, repos);
  const r = run(cfg, "check");
  assert.equal(r.code, 2);
  assert.match(r.err, pattern);
  assert.equal(r.out, "");
}

test("no config file in the current folder", () => {
  const { root } = workspace(base, { src: { [T]: "x\n" }, a: {} });
  const r = run(root, "check");
  assert.equal(r.code, 2);
  assert.match(r.err, /config not found: .*reposync\.json \(create reposync\.json or pass --config <file>\)/);
});

test("--config reads a config elsewhere, with paths relative to its folder", () => {
  const { root, cfg } = workspace(base, { src: { [T]: "x\n" }, a: { [T]: "x\n" } });
  fs.renameSync(path.join(cfg, "reposync.json"), path.join(cfg, "sync.json"));
  const r = run(root, "check", "--config", "config/sync.json");
  assert.equal(r.code, 0, r.err);
});

test("invalid JSON names the file", () => fails("{nope", /reposync\.json: .*JSON/));
test("missing source", () => fails({ repos: ["../a"], files: [T] }, /missing "source"/));
test("repos must be a list", () => fails({ source: "../src", files: [T] }, /"repos" must be a non-empty list/));
test("files must be a list", () => fails({ source: "../src", repos: ["../a"], files: [] }, /"files" must be a non-empty list/));
test("files must stay inside the repo", () => fails({ ...base, files: ["../x"] }, /file must be a path inside the repo: \.\.\/x/));
test("source folder not found", () => fails({ ...base, source: "../nope" }, /source folder not found: \.\.\/nope/));
test("repo folder not found", () => fails({ ...base, repos: ["../a", "../gone"] }, /repo folder not found: \.\.\/gone/));

test("repo that is not a git repo", () => {
  const { root, cfg } = workspace({ ...base, repos: ["../plain"] }, { src: { [T]: "x\n" } });
  fs.mkdirSync(path.join(root, "plain"));
  const r = run(cfg, "check");
  assert.equal(r.code, 2);
  assert.match(r.err, /repo is not a git repo: \.\.\/plain/);
});

test("source must have every file", () => fails(base, /source has no \.github\/workflows\/test\.yml/, { src: {}, a: {} }));
test("ignore must name a repo from repos", () => fails({ ...base, ignore: { "../b": [T] } }, /"ignore" names \.\.\/b, which is not in "repos"/));
test("ignore entries must be lists", () => fails({ ...base, ignore: { "../a": T } }, /"ignore" for \.\.\/a must be a non-empty list/));
