export interface SourceMapResource {
  url: string;
  content: string;
  type: 'original' | 'sourcemap';
  sourcePath?: string;
  extension?: string;
}

export interface DiscoveryResult {
  resources: SourceMapResource[];
  totalFound: number;
  errors: DiscoveryErrorDetail[];
}

export interface DiscoveryErrorDetail {
  url: string;
  reason: string;
  timestamp: Date;
}

export interface DownloadOptions {
  outputDir: string;
  preserveStructure: boolean;
  overwrite: boolean;
}

export interface CDPConfig {
  headless: boolean;
  timeout: number;
  userAgent?: string;
  cookies?: Array<{ name: string; value: string; domain?: string; path?: string }>;
}

export interface Logger {
  info(message: string, meta?: Record<string, unknown>): void;
  warn(message: string, meta?: Record<string, unknown>): void;
  error(message: string, meta?: Record<string, unknown>): void;
  debug(message: string, meta?: Record<string, unknown>): void;
}
