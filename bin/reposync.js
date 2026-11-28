#!/usr/bin/env node
import path from "node:path";
import { parseArgs } from "node:util";
import { loadConfig } from "../src/config.js";
import { apply, check, formatApply, formatCheck } from "../src/sync.js";

const HELP = `reposync: keep shared files identical across sibling git repos

  reposync check [--json]             compare each repo's files with the source: same, differs, missing, ignored
  reposync apply [--commit <message>] copy the source file where it differs or is missing
    --commit <message>                commit the synced files, one commit per changed repo (never pushes)
  --config <file>                     config file (default ./reposync.json)
  --json                              machine-readable output
  --help

Exits 1 when check finds a file that differs or is missing, or apply refuses a repo, 2 on errors.`;

function usage(message) {
  console.error(`reposync: ${message}\n\n${HELP}`);
  return 2;
}

function main() {
  let args;
  try {
    args = parseArgs({ allowPositionals: true, options: { config: { type: "string" }, commit: { type: "string" }, json: { type: "boolean" }, help: { type: "boolean", short: "h" } } });
  } catch (e) {
    return usage(e.message);
  }
  const { values, positionals } = args;
  if (values.help) {
    console.log(HELP);
    return 0;
  }
  const [command, ...rest] = positionals;
  if (command !== "check" && command !== "apply") return usage(command ? `unknown command: ${command}` : "missing command");
  if (rest.length) return usage(`unexpected argument: ${rest[0]}`);
  if (command === "check" && values.commit !== undefined) return usage("--commit only works with apply");
  if (command === "apply" && values.json) return usage("--json only works with check");
  if (values.commit !== undefined && !values.commit.trim()) return usage("--commit needs a message");
  const config = loadConfig(path.resolve(values.config ?? "reposync.json"));
  if (command === "check") {
    const c = check(config);
    console.log(values.json ? JSON.stringify(c, null, 2) : formatCheck(c));
    return c.ok ? 0 : 1;
  }
  const a = apply(config, { commit: values.commit });
  console.log(formatApply(a, { commit: values.commit }));
  return a.ok ? 0 : 1;
}

try {
  process.exitCode = main();
} catch (e) {
  console.error(`reposync: ${e.message}`);
  process.exitCode = 2;
}
