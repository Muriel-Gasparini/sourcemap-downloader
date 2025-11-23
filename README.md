# Sourcemap Downloader

## Important Notice

This tool downloads source maps from web applications. 

**Security Best Practice**: In production environments, source maps should never be served publicly. The recommended approach is to:

- Upload source maps to error tracking services (Sentry, Rollbar, etc.) via their APIs
- Use server-side source map hosting with authentication
- Disable source map generation in production builds
- Implement proper access controls if source maps must be available

## Overview

Sourcemap Downloader automates the process of discovering and downloading source maps from web applications. It uses Puppeteer to launch a headless Chrome browser, intercepts script parsing events via CDP, and extracts both inline and external source maps along with their original sources.

## Features

### Core Capabilities

**Automated Discovery**: Recursively discovers source maps referenced in JavaScript and CSS files

**Multiple Source Types**: Supports webpack internal sources, HTTP/HTTPS URLs, and data URIs

**Cloudflare Bypass**: Built-in strategy to handle Cloudflare protection challenges

**Path Sanitization**: Secure path handling to prevent directory traversal attacks

**Flexible Output**: Configurable output directory and file structure preservation

### Technical Highlights

**CDP Integration**: Direct Chrome DevTools Protocol communication for reliable script interception

**Type Safe**: Fully typed TypeScript codebase with strict type checking enabled

**Modular Architecture**: SOLID principles with dependency injection throughout

**Comprehensive Testing**: 91.68% test coverage with both unit and integration tests

**Error Handling**: Detailed error messages with context for debugging

## Installation

```bash
npm install
npm run build
```

## Usage

### Basic Usage

```bash
npm start -- --url https://example.com --output ./output
```

### Command Line Options

```
--url <url>           Target URL to analyze (required)
--output <dir>        Output directory for downloaded files (default: ./sourcemaps)
--max-depth <n>       Maximum recursion depth for discovery (default: 10)
--headless <bool>     Run browser in headless mode (default: true)
--timeout <ms>        Navigation timeout in milliseconds (default: 30000)
```

**Note**: Using `--headless false` is recommended for sites with bot detection (Cloudflare, etc.) as it presents a real browser window and avoids automated browser detection.

### Examples

Download source maps (recommended approach to avoid bot detection):

```bash
npm start -- --url https://app.example.com --output ./maps --headless false
```

Download with custom depth limit:

```bash
npm start -- --url https://example.com --max-depth 5 --output ./output --headless false
```

Download in headless mode (may be blocked by anti-bot systems):

```bash
npm start -- --url https://example.com --output ./output
```

## Architecture

### Component Overview

**BrowserClient**: Coordinates CDP session and manages browser lifecycle

**BrowserLauncher**: Handles Chrome browser launching and connection management

**ResourceFetcher**: Centralized resource fetching via HTTP and CDP

**SourceMapProcessor**: Parses and extracts sources from source map files

**SourceMapDiscovery**: Implements recursive source map discovery logic

**FileDownloader**: Manages file system operations with path sanitization

**CloudflareBypassStrategy**: Detects and bypasses Cloudflare challenges

### Data Flow

1. Launch headless Chrome browser via Puppeteer
2. Navigate to target URL and wait for network idle
3. Listen for CDP Debugger.scriptParsed events
4. Extract source map URLs from parsed scripts
5. Download source maps and embedded sources
6. Recursively discover referenced source maps
7. Sanitize paths and write files to output directory

## Development

### Prerequisites

Node.js 16 or higher
Chrome/Chromium browser installed

### Setup

```bash
npm install
npm run build
```

## Testing

The project maintains high test coverage with comprehensive unit and integration tests.

### Run Tests

```bash
npm test
```

### Coverage Report

```bash
npm run test:coverage
```

### Test Coverage

Overall: 91.68% statement coverage

BrowserClient: 90.9%
ResourceFetcher: 84.09%
SourceMapProcessor: 96.47%
SourceMapDiscovery: 96.42%
Utils: 100%

## Configuration

### Environment Variables

No environment variables required. All configuration is done via CLI arguments.

### TypeScript Configuration

The project uses strict TypeScript settings:

```json
{
  "strict": true,
  "noImplicitAny": true,
  "strictNullChecks": true
}
```

## Error Handling

The application provides detailed error messages with context:

**CDPConnectionError**: Browser connection or navigation failures

**DiscoveryError**: Source map discovery process errors

**FileSystemError**: File writing or directory creation failures

**DownloadError**: Resource download failures

All errors include the original error message and relevant context for debugging.

## Security

### Path Sanitization

All file paths are sanitized to prevent directory traversal attacks:

Removes parent directory references (..)
Strips forbidden characters
Validates against path traversal patterns
Normalizes webpack:// URLs

### Safe Defaults

Headless mode enabled by default
Network timeouts enforced
Path validation on all file operations

## Performance

### Optimizations

**Parallel Downloads**: Multiple resources downloaded concurrently

**Smart Caching**: Avoids re-processing already discovered URLs

**Network Idle Detection**: Waits for page to fully load before extraction

**Selective Fetching**: Only fetches necessary resources based on source map references

## Contributing

Contributions are welcome. Please ensure:

All tests pass (npm test)
Code coverage remains above 90%
TypeScript compilation succeeds (npm run build)
ESLint checks pass (npm run lint)

## License

MIT License. See [LICENSE](LICENSE) file for details.

## Technical Stack

**Runtime**: Node.js 16+
**Language**: TypeScript 5.x
**Browser Automation**: Puppeteer Core
**Testing**: Vitest with V8 coverage
**Linting**: ESLint with TypeScript support
**Validation**: Zod for schema validation
