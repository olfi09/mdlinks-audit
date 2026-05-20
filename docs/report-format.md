# Report format

The checker models a Markdown tree as a directed graph. Each local link is an edge from the source file to a resolved filesystem target. The report keeps the original target text and the absolute resolution so a reader can distinguish a typo from a moved file.

## Text output

Each missing target produces one line:

```text
docs/guide.md:12 -> ../setup.md (missing: /repo/setup.md)
```

The final line summarizes the traversal:

```text
checked 8 files, 21 local links, 1 missing
```

## JSON output

Pass `--json` to emit a single object with `filesChecked`, `linksChecked`, and `issues`. Each issue contains `file`, `line`, `target`, and `resolved`.

## Resolution rules

Relative targets are resolved from the directory of the source file. Fragment identifiers and query strings are removed before lookup. Targets with a URI scheme, protocol-relative targets, and site-root paths are not checked locally.

## Ignore prefixes

`--ignore` matches target prefixes. The common value `http` suppresses both `http://` and `https://` links, while still checking relative paths that do not begin with those letters.

## Limitations

The parser handles inline links and reference definitions. It does not validate anchors inside target files, expand globs, or fetch remote resources.
