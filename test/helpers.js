import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const bin = new URL("../bin/reposync.js", import.meta.url).pathname;

export const git = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

export function write(dir, files) {
  for (const [name, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), content);
  }
}

export function repo(root, name, files = {}) {
  const dir = path.join(root, name);
  fs.mkdirSync(dir);
  git(dir, "init", "-q", "-b", "main");
  for (const [key, value] of [["user.name", "Test"], ["user.email", "test@example.com"], ["commit.gpgsign", "false"], ["core.hooksPath", path.join(root, "hooks")]]) git(dir, "config", key, value);
  write(dir, { "README.md": `# ${name}\n`, ...files });
  git(dir, "add", "-A");
  git(dir, "commit", "-q", "-m", "Initial");
  return dir;
}

export function workspace(config, repos) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "reposync-test-"));
  for (const [name, files] of Object.entries(repos)) repo(root, name, files);
  const cfg = path.join(root, "config");
  fs.mkdirSync(cfg);
  write(cfg, { "reposync.json": typeof config === "string" ? config : JSON.stringify(config) });
  return { root, cfg };
}

export function run(cwd, ...args) {
  const r = spawnSync("node", [bin, ...args], { cwd, encoding: "utf8" });
  return { code: r.status, out: r.stdout, err: r.stderr };
}
