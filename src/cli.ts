import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { checkPaths } from './checker.ts';

interface CliOptions {
  paths: string[];
  ignore: string[];
  json: boolean;
}

function usage(): string {
  return [
    'Usage: mdlinks <path...> [--ignore <prefix>] [--json]',
    '',
    'Check relative links in Markdown files.',
    '',
    'Options:',
    '  --ignore <prefix>  Skip targets starting with the prefix; repeatable.',
    '  --json             Print the result as JSON.',
    '  -h, --help         Show this help.',
    '',
    'Exit codes: 0 clean, 1 missing targets, 2 usage or path error.',
  ].join('\n');
}

function parseArgs(argv: string[]): CliOptions {
  const paths: string[] = [];
  const ignore: string[] = [];
  let json = false;

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];

    if (arg === '-h' || arg === '--help') {
      console.log(usage());
      process.exit(0);
    }

    if (arg === '--json') {
      json = true;
      continue;
    }

    if (arg === '--ignore') {
      const value = argv[index + 1];
      if (value === undefined || value.startsWith('-')) {
        throw new Error('--ignore requires a value');
      }
      ignore.push(value);
      index += 1;
      continue;
    }

    if (arg.startsWith('--ignore=')) {
      const value = arg.slice('--ignore='.length);
      if (value === '') {
        throw new Error('--ignore requires a value');
      }
      ignore.push(value);
      continue;
    }

    if (arg.startsWith('-')) {
      throw new Error(`unknown option: ${arg}`);
    }

    paths.push(arg);
  }

  if (paths.length === 0) {
    paths.push('.');
  }

  return { paths, ignore, json };
}

export function run(argv: string[]): number {
  let options: CliOptions;

  try {
    options = parseArgs(argv);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(message);
    console.error(usage());
    return 2;
  }

  for (const path of options.paths) {
    if (!existsSync(path)) {
      console.error(`missing path: ${path}`);
      return 2;
    }
  }

  const result = checkPaths(options.paths, { ignore: options.ignore });

  if (options.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    for (const issue of result.issues) {
      console.log(`${issue.file}:${issue.line} -> ${issue.target} (missing: ${issue.resolved})`);
    }
    console.log(
      `checked ${result.filesChecked} files, ${result.linksChecked} local links, ${result.issues.length} missing`,
    );
  }

  return result.issues.length > 0 ? 1 : 0;
}

const entry = process.argv[1];
if (entry !== undefined && import.meta.url === pathToFileURL(entry).href) {
  process.exitCode = run(process.argv.slice(2));
}
