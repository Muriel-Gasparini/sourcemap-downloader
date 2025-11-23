import type { SourceMapResource, DiscoveryResult, DownloadOptions, CDPConfig } from './types.js';
import type { Page, CDPSession } from 'puppeteer-core';

export interface IBrowserClient {
  connect(url: string): Promise<void>;
  getSourceMaps(): Promise<SourceMapResource[]>;
  disconnect(): Promise<void>;
  getPage(): Page | null;
  getSession(): CDPSession | null;
}

export interface IDiscoveryEngine {
  discover(entryUrl: string): Promise<DiscoveryResult>;
}

export interface IDownloader {
  download(resources: SourceMapResource[], options: DownloadOptions): Promise<void>;
}

export interface IPathSanitizer {
  sanitize(path: string): string;
  validate(path: string): boolean;
  validateAndSanitize(path: string): string;
}

export interface IBrowserLauncher {
  launch(config: CDPConfig): Promise<{ browser: any; page: Page; cdpSession: CDPSession }>;
  close(): Promise<void>;
}

export interface IBypassStrategy {
  execute(page: Page): Promise<void>;
}

export interface IResourceFetcher {
  fetch(url: string): Promise<string | null>;
}

export interface DebuggerScript {
  scriptId: string;
  url: string;
  sourceMapURL?: string;
}

export interface ISourceMapProcessor {
  processScript(script: DebuggerScript): Promise<void>;
  processSourceMap(sourceMapUrl: string, sourceUrl: string): Promise<void>;
  getProcessedSources(): SourceMapResource[];
}
