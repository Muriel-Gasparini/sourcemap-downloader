import { z } from 'zod';
import { ValidationError } from '../core/errors.js';

const cliArgsSchema = z.object({
  url: z.string().url('Invalid URL format'),
  output: z.string().min(1, 'Output directory cannot be empty').default('./downloads'),
  preserveStructure: z.boolean().default(true),
  overwrite: z.boolean().default(false),
  maxDepth: z.number().int().min(1).max(50).default(10),
  headless: z.boolean().default(true),
  timeout: z.number().int().min(1000).max(120000).default(30000),
  verbose: z.boolean().default(false),
  cookiesFile: z.string().optional()
});

export type CLIArgs = z.infer<typeof cliArgsSchema>;

export class ArgumentParser {
  parse(rawArgs: string[]): CLIArgs {
    const parsed = this.parseRawArgs(rawArgs);

    try {
      return cliArgsSchema.parse(parsed);
    } catch (error) {
      if (error instanceof z.ZodError) {
        const messages = error.issues.map(e => `${e.path.join('.')}: ${e.message}`).join('\n');
        throw new ValidationError('Invalid CLI arguments', { errors: messages });
      }
      throw error;
    }
  }

  private parseRawArgs(rawArgs: string[]): Record<string, unknown> {
    const result: Record<string, unknown> = {};

    for (let i = 0; i < rawArgs.length; i++) {
      const arg = rawArgs[i];

      if (arg === '--url' || arg === '-u') {
        result.url = rawArgs[++i];
      } else if (arg === '--output' || arg === '-o') {
        result.output = rawArgs[++i];
      } else if (arg === '--preserve-structure') {
        result.preserveStructure = true;
      } else if (arg === '--no-preserve-structure') {
        result.preserveStructure = false;
      } else if (arg === '--overwrite') {
        result.overwrite = true;
      } else if (arg === '--max-depth') {
        result.maxDepth = parseInt(rawArgs[++i], 10);
      } else if (arg === '--headless') {
        result.headless = rawArgs[++i] !== 'false';
      } else if (arg === '--timeout') {
        result.timeout = parseInt(rawArgs[++i], 10);
      } else if (arg === '--verbose' || arg === '-v') {
        result.verbose = true;
      } else if (arg === '--cookies') {
        result.cookiesFile = rawArgs[++i];
      } else if (arg === '--help' || arg === '-h') {
        this.showHelp();
        process.exit(0);
      } else if (!arg.startsWith('-') && !result.url) {
        result.url = arg;
      }
    }

    return result;
  }

  private showHelp(): void {
    console.log(`
Sourcemap Downloader - CDP-based recursive sourcemap downloader

USAGE:
  sourcemap-dl <url> [options]
  sourcemap-dl --url <url> [options]

OPTIONS:
  -u, --url <url>              Target URL to download sourcemaps from (required)
  -o, --output <dir>           Output directory (default: ./downloads)
  --preserve-structure         Preserve directory structure (default: true)
  --no-preserve-structure      Flatten all files to output root
  --overwrite                  Overwrite existing files (default: false)
  --max-depth <number>         Maximum recursion depth (default: 10, max: 50)
  --headless <boolean>         Run browser in headless mode (default: true)
  --timeout <ms>               Page load timeout in milliseconds (default: 30000)
  --cookies <file>             Path to cookies JSON file (for bypassing auth/CF)
  -v, --verbose                Enable verbose logging
  -h, --help                   Show this help message

EXAMPLES:
  sourcemap-dl https://example.com
  sourcemap-dl https://example.com --output ./my-sources --overwrite
  sourcemap-dl --url https://example.com --max-depth 5 --verbose

SECURITY:
  - All file paths are sanitized to prevent path traversal attacks
  - Forbidden characters are automatically replaced
  - Maximum path length enforced (255 chars)
`);
  }
}
