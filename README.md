# mdlinks-audit

mdlinks-audit audits relative links in a Markdown tree. The command extracts inline links and reference definitions, resolves local targets from each source file's directory, and reports missing files without fetching remote pages.

## Quick start

```sh
node --experimental-strip-types src/cli.ts docs/ --ignore http
```

## Flags

| Flag | Argument | Effect |
| --- | --- | --- |
| `--ignore` | prefix | Skip targets that start with the prefix. Repeatable. `--ignore http` covers `http` and `https`. |
| `--json` | none | Emit the result object as JSON. |
| `-h`, `--help` | none | Print usage and exit 0. |

Positional arguments may be files or directories. Directories are traversed recursively; `.git` and `node_modules` are skipped. The default path is `.`.

## Sample input

```markdown
[setup](../setup.md)
[archive](archive/2024.md)
[remote](https://nodejs.org/api/)
```

## Sample output

```text
docs/guide.md:2 -> ../setup.md (missing: /repo/setup.md)
checked 4 files, 7 local links, 1 missing
```

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | No missing local targets. |
| `1` | At least one missing local target. |
| `2` | Usage error or unreadable path. |

## Resolution notes

Fragment identifiers and query strings are removed before lookup. Targets with a URI scheme, protocol-relative targets, and site-root paths are left alone. Ignore matching is prefix-based, so a value such as `http` suppresses both `http://` and `https://` targets.

## Tests

```sh
npm test
```

The test suite uses `node:test` and temporary directories. No network access is performed.
