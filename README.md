# reposync

Keep shared files identical across sibling git repos, such as the same GitHub Actions workflows in every package you maintain. Zero dependencies.

- **Check.** `reposync check` compares each repo's copy with the source repo and prints a unified diff for every file that drifted.
- **Apply.** `reposync apply` copies the source file where it differs or is missing, and refuses a repo where that file has uncommitted changes.
- **One commit per repo.** `--commit <message>` commits only the synced files in each changed repo. Nothing is ever pushed.
- **Exceptions.** `ignore` lets a repo keep its own version of a file.

## Requirements

- Node.js 20 or newer
- git

## Usage

Put a `reposync.json` next to your repos, or anywhere and pass `--config <file>`. Paths are relative to the config file's folder.

This is the config the Virling repos use. It lives in the npmship repo, which holds the source copies:

```json
{
  "source": ".",
  "repos": ["../memory", "../ccdoctor", "../ciwhy", "../subagents", "../reposync", "../commitcheck", "../rulecheck"],
  "files": [".github/workflows/test.yml", ".github/workflows/release.yml", ".github/workflows/ciwhy.yml", ".github/dependabot.yml"],
  "ignore": {
    "../memory": [".github/workflows/release.yml"],
    "../ciwhy": [".github/workflows/release.yml"]
  }
}
```

```bash
npx @virling/reposync check                        # report drift, exit 1 if any
npx @virling/reposync check --json                 # the same as JSON
npx @virling/reposync apply                        # copy the source files, leave them uncommitted
npx @virling/reposync apply --commit "Sync shared workflows"
npx @virling/reposync check --config ~/sync/reposync.json
```

A real run on the Virling repos, with the subagents repo rolled back to before its workflow actions were pinned to commit SHAs:

```
$ npx @virling/reposync check
source .

in sync
  ok    ../memory: 3 same, 1 ignored
  ok    ../ccdoctor: 4 same
  ok    ../ciwhy: 3 same, 1 ignored
  ok    ../reposync: 4 same
  ok    ../commitcheck: 4 same
  ok    ../rulecheck: 4 same

../subagents
  fail  .github/workflows/test.yml: differs
        --- ../subagents/.github/workflows/test.yml
        +++ .github/workflows/test.yml
        @@ -16,8 +16,8 @@ jobs:
                 os: [ubuntu-latest, macos-latest]
                 node: [20, 22, 24]
             steps:
        -      - uses: actions/checkout@v7
        -      - uses: actions/setup-node@v7
        +      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        +      - uses: actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1 # v7.1.0
                 with:
                   node-version: ${{ matrix.node }}
               - run: npm test
  fail  .github/workflows/release.yml: differs
        --- ../subagents/.github/workflows/release.yml
        +++ .github/workflows/release.yml
        @@ -19,10 +19,10 @@ jobs:
             env:
               TAG: ${{ inputs.tag || github.ref_name }}
             steps:
        -      - uses: actions/checkout@v7
        +      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
                 with:
                   ref: ${{ env.TAG }}
        -      - uses: actions/setup-node@v7
        +      - uses: actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1 # v7.1.0
                 with:
                   node-version: 24
                   registry-url: https://registry.npmjs.org
  fail  .github/workflows/ciwhy.yml: differs
        --- ../subagents/.github/workflows/ciwhy.yml
        +++ .github/workflows/ciwhy.yml
        @@ -13,4 +13,4 @@ jobs:
               actions: read
               pull-requests: write
             steps:
        -      - uses: virling/ciwhy@v0
        +      - uses: virling/ciwhy@fb039ec0d05bc5644dcc15314a8b44a33627d53f # v0.2.2
  fail  .github/dependabot.yml: missing

22 same, 3 differs, 1 missing, 2 ignored

$ npx @virling/reposync apply --commit "Sync shared workflows from npmship"
unchanged
  ok    ../memory
  ok    ../ccdoctor
  ok    ../ciwhy
  ok    ../reposync
  ok    ../commitcheck
  ok    ../rulecheck

../subagents
  ok    .github/workflows/test.yml: copied
  ok    .github/workflows/release.yml: copied
  ok    .github/workflows/ciwhy.yml: copied
  ok    .github/dependabot.yml: copied
  ok    committed a7607a1

Copied 4 files into 1 repo, 1 commit, nothing pushed
```

The diff shows what `apply` would change in that repo: `-` lines go away, `+` lines come from the source.

| Option | Meaning |
|---|---|
| `--config <file>` | Config file to use. Default: `reposync.json` in the current folder. |
| `--json` | With `check`: machine-readable output. |
| `--commit <message>` | With `apply`: commit the synced files, one commit per changed repo. Without it the files are copied and left uncommitted. |
| `--help` | Print usage. |

`check` exits 1 when any file differs or is missing. `apply` exits 1 when it refused a repo. Both exit 2 on a bad config, an unknown option or a git error.

## Config

| Key | Meaning |
|---|---|
| `source` | The repo whose files are the reference. |
| `repos` | The repos that should match it. |
| `files` | Paths inside each repo to keep identical. They must exist in `source`. |
| `ignore` | Optional. Maps a repo from `repos` to files it keeps its own version of. |

Every `source` and `repos` folder must exist and be a git repo.

## How apply works

For each repo, `apply` collects the files that differ or are missing. If any of them has uncommitted changes (`git status --porcelain`), the repo is refused and named with those files; other repos still sync. Otherwise the source files are copied in, creating folders as needed. With `--commit`, it runs `git add -- <files>` and `git commit -m <message> -- <files>`, so anything else you had staged stays out of the commit, and prints the new commit hash. It never pushes.

## More tools from Virling

- [agentmem](https://github.com/virling/agentmem): project memory for AI coding agents, shared across Claude Code, Cursor, Codex and other MCP clients.
- [ccdoctor](https://github.com/virling/ccdoctor): checks your Claude Code setup: hooks, MCP servers and plugins that are registered but not working.
- [ciwhy](https://github.com/virling/ciwhy): finds the real error in a failed GitHub Actions run and tells you if it is flaky.
- [commitcheck](https://github.com/virling/commitcheck): checks commit messages against simple rules, including AI tool attribution, in a git hook and in CI.
- [npmship](https://github.com/virling/npmship): releases an npm package and verifies it landed on npm, in CI and on GitHub.
- [rulecheck](https://github.com/virling/rulecheck): lints CLAUDE.md, AGENTS.md and other agent rule files for stale paths, missing scripts and duplicates.
- [subagents](https://github.com/virling/subagents): reviews what Claude Code subagents did in a session and flags repeated or wasted work.

## License

[PolyForm Noncommercial 1.0.0](LICENSE).
