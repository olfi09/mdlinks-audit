import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { checkFile, checkPaths, extractLinks, isIgnored } from '../src/checker.ts';

function withTempDir(run: (dir: string) => void): void {
  const dir = mkdtempSync(join(tmpdir(), 'mdlinks-'));
  try {
    run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('extracts inline links and reference definitions outside fences', () => {
  const source = [
    '[guide](docs/guide.md)',
    '![logo](assets/logo.png)',
    '```',
    '[hidden](missing.md)',
    '```',
    '[spec]: ../spec.md',
  ].join('\n');

  const links = extractLinks(source, 'README.md');
  assert.deepEqual(
    links.map((link) => link.target),
    ['docs/guide.md', 'assets/logo.png', '../spec.md'],
  );
});

test('reports a missing relative target', () => {
  withTempDir((dir) => {
    const file = join(dir, 'README.md');
    writeFileSync(file, '[missing](not-there.md)\n[external](https://nodejs.org/api/)\n', 'utf8');

    const result = checkFile(file);
    assert.equal(result.linksChecked, 1);
    assert.equal(result.issues.length, 1);
    assert.match(result.issues[0].resolved, /not-there\.md$/);
  });
});

test('strips fragments and queries before resolving', () => {
  withTempDir((dir) => {
    const target = join(dir, 'guide.md');
    const file = join(dir, 'README.md');
    writeFileSync(target, '# Guide\n', 'utf8');
    writeFileSync(file, '[guide](guide.md#top)\n[guide again](guide.md?plain=1)\n', 'utf8');

    const result = checkFile(file);
    assert.equal(result.linksChecked, 2);
    assert.equal(result.issues.length, 0);
  });
});

test('honors ignore prefixes and external schemes', () => {
  withTempDir((dir) => {
    const file = join(dir, 'README.md');
    writeFileSync(
      file,
      '[archive](http-archive.md)\n[site](https://nodejs.org/)\n[fragment](#local)\n',
      'utf8',
    );

    const result = checkFile(file, { ignore: ['http'] });
    assert.equal(result.linksChecked, 0);
    assert.equal(isIgnored('https://nodejs.org/', ['http']), true);
  });
});

test('walks directories and checks nested markdown files', () => {
  withTempDir((dir) => {
    const docs = join(dir, 'docs');
    mkdirSync(docs);
    writeFileSync(join(dir, 'README.md'), '[guide](docs/guide.md)\n', 'utf8');
    writeFileSync(join(docs, 'guide.md'), '[back](../README.md#top)\n', 'utf8');

    const result = checkPaths([dir]);
    assert.equal(result.filesChecked, 2);
    assert.equal(result.linksChecked, 2);
    assert.equal(result.issues.length, 0);
  });
});
