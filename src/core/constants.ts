export const DEFAULT_CONFIG = {
  CDP: {
    HEADLESS: true,
    TIMEOUT: 30000,
    USER_AGENT: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36'
  },
  DOWNLOAD: {
    OUTPUT_DIR: './downloads',
    PRESERVE_STRUCTURE: true,
    OVERWRITE: false,
    MAX_CONCURRENT: 5
  },
  DISCOVERY: {
    MAX_DEPTH: 10,
    TIMEOUT_PER_RESOURCE: 5000
  }
} as const;

export const SOURCEMAP_PATTERNS = {
  INLINE_COMMENT: /\/\/[@#]\s*sourceMappingURL=(.+)/,
  BLOCK_COMMENT: /\/\*[@#]\s*sourceMappingURL=(.+)\s*\*\//,
  WEBPACK_PROTOCOL: /^webpack:\/\//,
  HTTP_PROTOCOL: /^https?:\/\//
} as const;

export const FORBIDDEN_PATH_CHARS = /[<>:"|?*\x00-\x1F]/g;
export const PATH_TRAVERSAL = /\.\.[\/\\]/g;
