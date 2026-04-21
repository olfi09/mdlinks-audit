import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';

export interface LinkOccurrence {
  file: string;
  line: number;
  target: string;
}

export interface MissingLink {
  file: string;
  line: number;
  target: string;
  resolved: string;
}

export interface CheckOptions {
  ignore?: string[];
}

export interface CheckResult {
  filesChecked: number;
  linksChecked: number;
  issues: MissingLink[];
}

const INLINE_LINK = /!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
const REFERENCE_DEF = /^\s{0,3}\[[^\]]+\]:\s*(\S+)/;
const FENCE = /^\s*(```|~~~)/;

export function extractLinks(source: string, file = 'input.md'): LinkOccurrence[] {
  const links: LinkOccurrence[] = [];
  const lines = source.split(/\r?\n/);
  let inFence = false;

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];

    if (FENCE.test(line)) {
      inFence = !inFence;
      continue;
    }

    if (inFence) {
      continue;
    }

    INLINE_LINK.lastIndex = 0;
    let match: RegExpExecArray | null = INLINE_LINK.exec(line);
    while (match !== null) {
      links.push({ file, line: index + 1, target: match[1] });
      match = INLINE_LINK.exec(line);
    }

    const reference = REFERENCE_DEF.exec(line);
    if (reference !== null) {
      links.push({ file, line: index + 1, target: reference[1] });
    }
  }

  return links;
}

export function isIgnored(target: string, ignore: string[] = []): boolean {
  return ignore.some((prefix) => prefix.length > 0 && target.startsWith(prefix));
}

function localPath(target: string): string | null {
  const trimmed = target.trim();

  if (trimmed === '' || trimmed.startsWith('#')) {
    return null;
  }

  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed) || trimmed.startsWith('//')) {
    return null;
  }

  if (trimmed.startsWith('/')) {
    return null;
  }

  const withoutFragment = trimmed.split('#')[0].split('?')[0];
  if (withoutFragment === '') {
    return null;
  }

  try {
    return decodeURIComponent(withoutFragment);
  } catch {
    return withoutFragment;
  }
}

export function checkFile(file: string, options: CheckOptions = {}): { linksChecked: number; issues: MissingLink[] } {
  const source = readFileSync(file, 'utf8');
  const links = extractLinks(source, file);
  const issues: MissingLink[] = [];
  let linksChecked = 0;

  for (const link of links) {
    if (isIgnored(link.target, options.ignore)) {
      continue;
    }

    const local = localPath(link.target);
    if (local === null) {
      continue;
    }

    linksChecked += 1;
    const resolved = resolve(dirname(file), local);
    if (!existsSync(resolved)) {
      issues.push({ file: link.file, line: link.line, target: link.target, resolved });
    }
  }

  return { linksChecked, issues };
}

export function collectMarkdownFiles(paths: string[]): string[] {
  const files: string[] = [];

  const visit = (entry: string): void => {
    const info = statSync(entry);

    if (info.isDirectory()) {
      for (const name of readdirSync(entry)) {
        if (name === '.git' || name === 'node_modules') {
          continue;
        }
        visit(join(entry, name));
      }
      return;
    }

    if (info.isFile() && extname(entry).toLowerCase() === '.md') {
      files.push(entry);
    }
  };

  for (const path of paths) {
    if (existsSync(path)) {
      visit(path);
    }
  }

  return files.sort((left, right) => left.localeCompare(right));
}

export function checkPaths(paths: string[], options: CheckOptions = {}): CheckResult {
  const files = collectMarkdownFiles(paths);
  const issues: MissingLink[] = [];
  let linksChecked = 0;

  for (const file of files) {
    const result = checkFile(file, options);
    linksChecked += result.linksChecked;
    issues.push(...result.issues);
  }

  return { filesChecked: files.length, linksChecked, issues };
}
