# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.1.1] - 2026-12-01

### Changed

- Clearer npm description and search keywords.

## [0.1.0] - 2026-11-30

### Added

- `reposync check [--json]`: compares each repo's copy of the shared files with the source repo and reports `same`, `differs` (with a unified diff), `missing` or `ignored`. Exits 1 when a file differs or is missing.
- `reposync apply`: copies the source file into each repo where it differs or is missing, creating folders, and refuses a repo whose target file has uncommitted changes. `--commit <message>` makes one commit per changed repo with only the synced files. It never pushes.
- `reposync.json` config with `source`, `repos`, `files` and per-repo `ignore`, found in the current folder or passed with `--config <file>`, with clear errors for a missing source, a missing repo folder or a folder that is not a git repo.

[Unreleased]: https://github.com/virling/reposync/compare/v0.1.1...HEAD
[0.1.1]: https://github.com/virling/reposync/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/virling/reposync/releases/tag/v0.1.0
