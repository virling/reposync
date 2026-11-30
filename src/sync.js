import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const git = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trimEnd();

function diff(cwd, from, to) {
  try {
    execFileSync("git", ["diff", "--no-index", "--color=never", "--", from, to], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    return "";
  } catch (e) {
    // git diff --no-index exits 1 when the files differ; its headers drop the leading / of absolute paths
    if (e.status === 1 && e.stdout) return `--- ${from}\n+++ ${to}\n${e.stdout.replace(/^[\s\S]*?\n\+\+\+ [^\n]*\n/, "").trimEnd()}`;
    throw e;
  }
}

export function check(config) {
  const results = [];
  for (const repo of config.repos) {
    for (const file of config.files) {
      const src = path.join(config.source, file);
      const dst = path.join(repo.dir, file);
      let status = "same";
      if (repo.ignore.includes(file)) status = "ignored";
      else if (!fs.existsSync(dst)) status = "missing";
      else if (!fs.readFileSync(src).equals(fs.readFileSync(dst))) status = "differs";
      const r = { repo: repo.name, file, status };
      if (status === "differs") r.diff = diff(config.base, path.join(repo.name, file), path.join(config.sourceName, file));
      results.push(r);
    }
  }
  return { source: config.sourceName, ok: results.every((r) => r.status === "same" || r.status === "ignored"), results };
}

export function apply(config, { commit } = {}) {
  const { results } = check(config);
  const repos = [];
  for (const repo of config.repos) {
    const files = results.filter((r) => r.repo === repo.name && (r.status === "differs" || r.status === "missing")).map((r) => r.file);
    const out = { repo: repo.name, files, dirty: [], commit: null };
    repos.push(out);
    if (!files.length) continue;
    out.dirty = git(repo.dir, "status", "--porcelain", "--", ...files).split("\n").filter(Boolean).map((l) => l.slice(3));
    if (out.dirty.length) continue;
    for (const file of files) {
      fs.mkdirSync(path.dirname(path.join(repo.dir, file)), { recursive: true });
      fs.copyFileSync(path.join(config.source, file), path.join(repo.dir, file));
    }
    if (!commit) continue;
    git(repo.dir, "add", "--", ...files);
    git(repo.dir, "commit", "-q", "-m", commit, "--", ...files);
    out.commit = git(repo.dir, "rev-parse", "--short", "HEAD");
  }
  return { ok: repos.every((r) => !r.dirty.length), repos };
}

function sections(rows) {
  const lines = [];
  for (const section of new Set(rows.map((r) => r.section))) {
    lines.push(section);
    for (const r of rows.filter((r) => r.section === section)) {
      lines.push(`  ${r.level.padEnd(5)} ${r.name}${r.detail ? `: ${r.detail}` : ""}`);
      if (r.extra) lines.push(r.extra.replace(/^/gm, "        "));
    }
    lines.push("");
  }
  return lines;
}

export function formatCheck(c) {
  const clean = (r) => r.status === "same" || r.status === "ignored";
  const repos = [...new Set(c.results.map((r) => r.repo))];
  const inSync = repos.filter((repo) => c.results.filter((r) => r.repo === repo).every(clean));
  const tally = (list) => ["same", "ignored"].map((s) => [list.filter((r) => r.status === s).length, s]).filter(([n]) => n).map(([n, s]) => `${n} ${s}`).join(", ");
  const rows = [
    ...inSync.map((repo) => ({ section: "in sync", level: "ok", name: repo, detail: tally(c.results.filter((r) => r.repo === repo)) })),
    ...c.results.filter((r) => !inSync.includes(r.repo)).map((r) => ({ section: r.repo, level: clean(r) ? "ok" : "fail", name: r.file, detail: r.status, extra: r.diff })),
  ];
  const count = (s) => c.results.filter((r) => r.status === s).length;
  return [`source ${c.source}`, "", ...sections(rows), `${count("same")} same, ${count("differs")} differs, ${count("missing")} missing, ${count("ignored")} ignored`].join("\n");
}

export function formatApply(a, { commit } = {}) {
  const rows = [];
  for (const r of a.repos) {
    if (!r.files.length) rows.push({ section: "unchanged", level: "ok", name: r.repo });
    else if (r.dirty.length) rows.push({ section: r.repo, level: "fail", name: "refused", detail: `uncommitted changes in ${r.dirty.join(", ")}` });
    else {
      for (const f of r.files) rows.push({ section: r.repo, level: "ok", name: f, detail: "copied" });
      if (r.commit) rows.push({ section: r.repo, level: "ok", name: `committed ${r.commit}` });
    }
  }
  const changed = a.repos.filter((r) => r.files.length && !r.dirty.length);
  const files = changed.reduce((n, r) => n + r.files.length, 0);
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
  let last = `Copied ${plural(files, "file")} into ${plural(changed.length, "repo")}`;
  if (changed.length && !commit) last += ". Left uncommitted; review and commit them yourself";
  if (changed.length && commit) last += `, ${plural(changed.length, "commit")}, nothing pushed`;
  const refused = a.repos.filter((r) => r.dirty.length).length;
  if (refused) last += `. Refused ${plural(refused, "repo")} with uncommitted changes`;
  return [...sections(rows), last].join("\n");
}
