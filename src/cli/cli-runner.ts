import { readFile } from 'fs/promises';
import type { Logger } from '../core/types.js';
import { ConsoleLogger } from '../core/logger.js';
import { BrowserClient } from '../cdp/browser-client.js';
import { BrowserLauncher } from '../cdp/browser-launcher.js';
import { CloudflareBypassStrategy } from '../cdp/bypass-strategy.js';
import { ResourceFetcher } from '../cdp/resource-fetcher.js';
import { SourceMapProcessor } from '../cdp/sourcemap-processor.js';
import { SourceMapDiscovery } from '../discovery/sourcemap-discovery.js';
import { FileDownloader } from '../downloader/file-downloader.js';
import { ArgumentParser, type CLIArgs } from './argument-parser.js';
import { SourceMapDownloaderError, ValidationError } from '../core/errors.js';

export class CLIRunner {
  private readonly logger: Logger;
  private readonly argumentParser: ArgumentParser;

  constructor() {
    this.logger = new ConsoleLogger('info');
    this.argumentParser = new ArgumentParser();
  }

  async run(rawArgs: string[]): Promise<void> {
    try {
      const args = this.argumentParser.parse(rawArgs);

      if (args.verbose) {
        (this.logger as ConsoleLogger) = new ConsoleLogger('debug');
      }

      this.logger.info('Sourcemap Downloader started', {
        url: args.url,
        output: args.output
      });

      await this.execute(args);

      this.logger.info('Process completed successfully');
      process.exit(0);
    } catch (error) {
      this.handleError(error);
      process.exit(1);
    }
  }

  private async execute(args: CLIArgs): Promise<void> {
    let cookies;
    if (args.cookiesFile) {
      try {
        const cookiesContent = await readFile(args.cookiesFile, 'utf-8');
        cookies = JSON.parse(cookiesContent) as Array<{ name: string; value: string; domain?: string; path?: string }>;
        this.logger.info('Cookies loaded from file', { count: cookies.length, file: args.cookiesFile });
      } catch (error) {
        throw new ValidationError('Failed to load cookies file', {
          file: args.cookiesFile,
          error: error instanceof Error ? error.message : String(error)
        });
      }
    }

    const launcher = new BrowserLauncher(this.logger);
    const bypassStrategy = new CloudflareBypassStrategy(this.logger, args.headless);
    const resourceFetcher = new ResourceFetcher(this.logger);
    const sourceMapProcessor = new SourceMapProcessor(this.logger, resourceFetcher);

    const browserClient = new BrowserClient(
      {
        headless: args.headless,
        timeout: args.timeout,
        cookies
      },
      this.logger,
      launcher,
      bypassStrategy,
      resourceFetcher,
      sourceMapProcessor
    );

    const discovery = new SourceMapDiscovery(
      browserClient,
      this.logger,
      args.maxDepth
    );

    const downloader = new FileDownloader(this.logger);

    this.logger.info('Starting discovery phase');
    const result = await discovery.discover(args.url);

    if (result.totalFound === 0) {
      this.logger.warn('No sourcemaps found');
      return;
    }

    this.logger.info('Starting download phase', { totalFiles: result.totalFound });
    await downloader.download(result.resources, {
      outputDir: args.output,
      preserveStructure: args.preserveStructure,
      overwrite: args.overwrite
    });

    if (result.errors.length > 0) {
      this.logger.warn('Discovery completed with errors', {
        errorCount: result.errors.length
      });

      if (args.verbose) {
        result.errors.forEach(err => {
          this.logger.error(`Error on ${err.url}: ${err.reason} `);
        });
      }
    }
  }

  private handleError(error: unknown): void {
    if (error instanceof SourceMapDownloaderError) {
      this.logger.error(`[${error.code}] ${error.message} `, error.details);
    } else if (error instanceof Error) {
      this.logger.error(`Unexpected error: ${error.message} `, {
        stack: error.stack
      });
    } else {
      this.logger.error('Unknown error occurred', { error: String(error) });
    }
  }
}
