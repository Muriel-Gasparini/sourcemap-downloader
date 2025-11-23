import type { IDiscoveryEngine, IBrowserClient } from '../core/interfaces.js';
import type { DiscoveryResult, SourceMapResource, Logger } from '../core/types.js';
import { DiscoveryError } from '../core/errors.js';
import { SOURCEMAP_PATTERNS, DEFAULT_CONFIG } from '../core/constants.js';
import { resolveUrl } from '../core/utils.js';

import type { DiscoveryErrorDetail } from '../core/types.js';

export class SourceMapDiscovery implements IDiscoveryEngine {
  private readonly visitedUrls = new Set<string>();
  private readonly discoveredResources: SourceMapResource[] = [];
  private readonly errors: DiscoveryErrorDetail[] = [];

  constructor(
    private readonly browserClient: IBrowserClient,
    private readonly logger: Logger,
    private readonly maxDepth: number = DEFAULT_CONFIG.DISCOVERY.MAX_DEPTH
  ) { }

  async discover(entryUrl: string): Promise<DiscoveryResult> {
    this.logger.info('Starting sourcemap discovery', { entryUrl, maxDepth: this.maxDepth });

    try {
      await this.browserClient.connect(entryUrl);
      await this.discoverRecursive(entryUrl, 0);
      await this.browserClient.disconnect();

      this.logger.info('Discovery completed', {
        totalFound: this.discoveredResources.length,
        errors: this.errors.length
      });

      return {
        resources: this.discoveredResources,
        totalFound: this.discoveredResources.length,
        errors: this.errors
      };
    } catch (error) {
      await this.browserClient.disconnect();
      throw new DiscoveryError(
        'Discovery process failed',
        {
          entryUrl,
          originalError: error instanceof Error ? error.message : String(error)
        }
      );
    }
  }

  private async discoverRecursive(url: string, depth: number): Promise<void> {
    if (depth >= this.maxDepth) {
      this.logger.debug('Max depth reached', { url, depth });
      return;
    }

    if (this.visitedUrls.has(url)) {
      this.logger.debug('URL already visited', { url });
      return;
    }

    this.visitedUrls.add(url);
    this.logger.debug('Discovering resources', { url, depth });

    try {
      const resources = await this.browserClient.getSourceMaps();

      for (const resource of resources) {
        if (!this.isAlreadyDiscovered(resource.url)) {
          this.discoveredResources.push(resource);
          this.logger.debug('Resource discovered', {
            url: resource.url,
            type: resource.type
          });

          if (this.hasSourceMapReference(resource.content)) {
            const sourceMapUrl = this.extractSourceMapUrl(resource.content, url);
            if (sourceMapUrl) {
              await this.discoverRecursive(sourceMapUrl, depth + 1);
            }
          }
        }
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      this.logger.warn('Error discovering URL', { url, error: errorMessage });
      this.errors.push({
        url,
        reason: errorMessage,
        timestamp: new Date()
      });
    }
  }

  private isAlreadyDiscovered(url: string): boolean {
    return this.discoveredResources.some(r => r.url === url);
  }

  private hasSourceMapReference(content: string): boolean {
    return SOURCEMAP_PATTERNS.INLINE_COMMENT.test(content) ||
      SOURCEMAP_PATTERNS.BLOCK_COMMENT.test(content);
  }

  private extractSourceMapUrl(content: string, baseUrl: string): string | null {
    const inlineMatch = content.match(SOURCEMAP_PATTERNS.INLINE_COMMENT);
    const blockMatch = content.match(SOURCEMAP_PATTERNS.BLOCK_COMMENT);

    const relativeUrl = (inlineMatch?.[1] || blockMatch?.[1])?.trim();

    if (!relativeUrl) {
      return null;
    }

    return resolveUrl(relativeUrl, baseUrl);
  }
}
