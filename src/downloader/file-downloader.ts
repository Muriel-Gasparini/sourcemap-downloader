import { mkdir, writeFile, access, constants } from 'fs/promises';
import { dirname, join } from 'path';
import type { IDownloader, IPathSanitizer } from '../core/interfaces.js';
import type { SourceMapResource, DownloadOptions, Logger } from '../core/types.js';
import { DownloadError, FileSystemError } from '../core/errors.js';
import { PathSanitizer } from './path-sanitizer.js';

export class FileDownloader implements IDownloader {
  private readonly pathSanitizer: IPathSanitizer;

  constructor(private readonly logger: Logger) {
    this.pathSanitizer = new PathSanitizer();
  }

  async download(resources: SourceMapResource[], options: DownloadOptions): Promise<void> {
    this.logger.info('Starting download', {
      totalResources: resources.length,
      outputDir: options.outputDir
    });

    await this.ensureOutputDirectory(options.outputDir);

    const downloadPromises = resources.map(resource =>
      this.downloadSingle(resource, options)
    );

    const results = await Promise.allSettled(downloadPromises);

    const failed = results.filter(r => r.status === 'rejected');
    const succeeded = results.filter(r => r.status === 'fulfilled');

    this.logger.info('Download completed', {
      succeeded: succeeded.length,
      failed: failed.length
    });

    if (failed.length > 0) {
      this.logger.warn('Some downloads failed', {
        failedCount: failed.length,
        errors: failed.map((r, idx) =>
          r.status === 'rejected' ? { index: idx, reason: r.reason } : null
        ).filter(Boolean)
      });
    }
  }

  private async downloadSingle(
    resource: SourceMapResource,
    options: DownloadOptions
  ): Promise<void> {
    try {
      const relativePath = this.extractRelativePath(resource.url);
      const sanitizedPath = this.pathSanitizer.validateAndSanitize(relativePath);
      const pathWithExtension = this.ensureExtension(sanitizedPath, resource.extension);

      const fullPath = options.preserveStructure
        ? join(options.outputDir, pathWithExtension)
        : join(options.outputDir, this.getFileName(pathWithExtension));

      const fileExists = await this.fileExists(fullPath);

      if (fileExists && !options.overwrite) {
        this.logger.debug('Skipping existing file', { path: fullPath });
        return;
      }

      await this.ensureOutputDirectory(dirname(fullPath));

      await writeFile(fullPath, resource.content, 'utf-8');

      this.logger.debug('File downloaded', {
        url: resource.url,
        path: fullPath,
        size: resource.content.length
      });
    } catch (error) {
      throw new DownloadError(
        `Failed to download ${resource.url}`,
        {
          url: resource.url,
          originalError: error instanceof Error ? error.message : String(error)
        }
      );
    }
  }

  private extractRelativePath(url: string): string {
    try {
      if (url.startsWith('webpack://')) {
        return url.replace('webpack://', '');
      }

      if (url.startsWith('http://') || url.startsWith('https://')) {
        const parsed = new URL(url);
        return parsed.pathname.substring(1);
      }

      return url;
    } catch {
      return url;
    }
  }

  private getFileName(path: string): string {
    const segments = path.split('/');
    return segments[segments.length - 1] || 'unknown.js';
  }

  private ensureExtension(filePath: string, extension?: string): string {
    if (!extension) {
      return filePath;
    }

    const hasExtension = /\.[a-zA-Z0-9]+$/.test(filePath);
    if (hasExtension) {
      return filePath;
    }

    return `${filePath}.${extension}`;
  }

  private async ensureOutputDirectory(dirPath: string): Promise<void> {
    try {
      await mkdir(dirPath, { recursive: true });
    } catch (error) {
      throw new FileSystemError(
        `Failed to create directory ${dirPath}`,
        {
          dirPath,
          originalError: error instanceof Error ? error.message : String(error)
        }
      );
    }
  }

  private async fileExists(filePath: string): Promise<boolean> {
    try {
      await access(filePath, constants.F_OK);
      return true;
    } catch {
      return false;
    }
  }
}
