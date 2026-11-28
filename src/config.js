import fs from "node:fs";
import path from "node:path";

const isStringList = (v) => Array.isArray(v) && v.length > 0 && v.every((x) => typeof x === "string" && x);

function gitDir(base, rel, label) {
  const dir = path.resolve(base, rel);
  if (!fs.existsSync(dir)) throw new Error(`${label} folder not found: ${rel} (${dir})`);
  if (!fs.existsSync(path.join(dir, ".git"))) throw new Error(`${label} is not a git repo: ${rel} (${dir})`);
  return dir;
}

export function loadConfig(file) {
  if (!fs.existsSync(file)) throw new Error(`config not found: ${file} (create reposync.json or pass --config <file>)`);
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (e) {
    throw new Error(`${file}: ${e.message}`);
  }
  const base = path.dirname(path.resolve(file));
  if (typeof raw.source !== "string" || !raw.source) throw new Error(`${file}: missing "source" (the repo to copy from)`);
  if (!isStringList(raw.repos)) throw new Error(`${file}: "repos" must be a non-empty list of folders`);
  if (!isStringList(raw.files)) throw new Error(`${file}: "files" must be a non-empty list of paths`);
  for (const f of raw.files) {
    if (path.isAbsolute(f) || path.normalize(f).startsWith("..")) throw new Error(`${file}: file must be a path inside the repo: ${f}`);
  }
  const source = gitDir(base, raw.source, "source");
  for (const f of raw.files) {
    if (!fs.existsSync(path.join(source, f))) throw new Error(`source has no ${f} (${path.join(source, f)})`);
  }
  const repos = raw.repos.map((name) => ({ name, dir: gitDir(base, name, "repo"), ignore: [] }));
  for (const [name, list] of Object.entries(raw.ignore ?? {})) {
    const repo = repos.find((r) => r.dir === path.resolve(base, name));
    if (!repo) throw new Error(`${file}: "ignore" names ${name}, which is not in "repos"`);
    if (!isStringList(list)) throw new Error(`${file}: "ignore" for ${name} must be a non-empty list of paths`);
    repo.ignore = list;
  }
  return { base, source, sourceName: raw.source, repos, files: raw.files };
}
