export abstract class SourceMapDownloaderError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly details?: Record<string, unknown>
  ) {
    super(message);
    this.name = this.constructor.name;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class CDPConnectionError extends SourceMapDownloaderError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, 'CDP_CONNECTION_ERROR', details);
  }
}

export class DiscoveryError extends SourceMapDownloaderError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, 'DISCOVERY_ERROR', details);
  }
}

export class DownloadError extends SourceMapDownloaderError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, 'DOWNLOAD_ERROR', details);
  }
}

export class ValidationError extends SourceMapDownloaderError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, 'VALIDATION_ERROR', details);
  }
}

export class FileSystemError extends SourceMapDownloaderError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, 'FILESYSTEM_ERROR', details);
  }
}
