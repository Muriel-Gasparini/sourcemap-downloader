import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SourceMapProcessor } from './sourcemap-processor.js';
import type { IResourceFetcher } from '../core/interfaces.js';
import type { Logger } from '../core/types.js';

describe('SourceMapProcessor', () => {
    let processor: SourceMapProcessor;
    let mockResourceFetcher: IResourceFetcher;
    let mockLogger: Logger;

    beforeEach(() => {
        mockResourceFetcher = {
            fetch: vi.fn(),
        };

        mockLogger = {
            info: vi.fn(),
            warn: vi.fn(),
            error: vi.fn(),
            debug: vi.fn(),
        };

        processor = new SourceMapProcessor(mockLogger, mockResourceFetcher);
    });

    it('should process webpack script and extract source', async () => {
        const script = {
            scriptId: '1',
            url: 'webpack://src/index.ts',
        };

        vi.mocked(mockResourceFetcher.fetch).mockResolvedValue('console.log("test")');

        await processor.processScript(script);

        const sources = processor.getProcessedSources();
        expect(sources).toHaveLength(1);
        expect(sources[0]).toEqual({
            url: 'webpack://src/index.ts',
            content: 'console.log("test")',
            type: 'original',
            sourcePath: 'index.ts',
            extension: 'ts',
        });
    });

    it('should process sourcemap and extract sources', async () => {
        const sourceMapUrl = 'https://example.com/script.js.map';
        const baseUrl = 'https://example.com/script.js';
        const sourceMapContent = JSON.stringify({
            version: 3,
            sources: ['src/index.ts'],
            sourcesContent: ['console.log("test")'],
            mappings: '',
        });

        vi.mocked(mockResourceFetcher.fetch).mockResolvedValue(sourceMapContent);

        await processor.processSourceMap(sourceMapUrl, baseUrl);

        const sources = processor.getProcessedSources();
        expect(sources).toHaveLength(1);
        expect(sources[0]).toEqual({
            url: 'webpack://src/index.ts',
            content: 'console.log("test")',
            type: 'original',
            sourcePath: 'src/index.ts',
            extension: 'ts',
        });
    });

    it('should handle fetch errors gracefully', async () => {
        const script = {
            scriptId: '1',
            url: 'webpack://src/index.ts',
        };

        vi.mocked(mockResourceFetcher.fetch).mockRejectedValue(new Error('Fetch failed'));

        await processor.processScript(script);

        expect(mockLogger.debug).toHaveBeenCalledWith(expect.stringContaining('Failed to process script'), expect.any(Object));
    });

    it('should skip already processed URLs', async () => {
        const script = {
            scriptId: '1',
            url: 'webpack://src/index.ts',
        };

        vi.mocked(mockResourceFetcher.fetch).mockResolvedValue('console.log("test")');

        // Process once
        await processor.processScript(script);

        // Process again - should be skipped
        await processor.processScript(script);

        // Fetch should only be called once
        expect(mockResourceFetcher.fetch).toHaveBeenCalledTimes(1);
    });

    it('should handle missing sourcemap content', async () => {
        const sourceMapUrl = 'https://example.com/script.js.map';
        const baseUrl = 'https://example.com/script.js';

        vi.mocked(mockResourceFetcher.fetch).mockResolvedValue(null);

        await processor.processSourceMap(sourceMapUrl, baseUrl);

        expect(mockLogger.debug).toHaveBeenCalledWith('Could not fetch sourcemap', expect.any(Object));
    });

    it('should handle sourcemap processing errors', async () => {
        const sourceMapUrl = 'https://example.com/script.js.map';
        const baseUrl = 'https://example.com/script.js';

        vi.mocked(mockResourceFetcher.fetch).mockRejectedValue(new Error('Fetch failed'));

        await processor.processSourceMap(sourceMapUrl, baseUrl);

        expect(mockLogger.debug).toHaveBeenCalledWith('Failed to process sourcemap', expect.any(Object));
    });

    it('should fetch individual sources if sourcesContent is missing', async () => {
        const sourceMapUrl = 'https://example.com/script.js.map';
        const baseUrl = 'https://example.com/script.js';
        const sourceMapContent = JSON.stringify({
            version: 3,
            sources: ['src/index.ts'],
            // No sourcesContent
            mappings: '',
        });

        vi.mocked(mockResourceFetcher.fetch)
            .mockResolvedValueOnce(sourceMapContent) // First call for sourcemap
            .mockResolvedValueOnce('console.log("fetched")'); // Second call for source

        await processor.processSourceMap(sourceMapUrl, baseUrl);

        const sources = processor.getProcessedSources();
        expect(sources).toHaveLength(1);
        expect(sources[0]).toEqual({
            url: 'webpack://src/index.ts',
            content: 'console.log("fetched")',
            type: 'original',
            sourcePath: 'src/index.ts',
            extension: 'ts',
        });
    });
});
