import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SourceMapDiscovery } from './sourcemap-discovery.js';
import type { IBrowserClient } from '../core/interfaces.js';
import type { Logger } from '../core/types.js';

describe('SourceMapDiscovery', () => {
    let discovery: SourceMapDiscovery;
    let mockBrowserClient: IBrowserClient;
    let mockLogger: Logger;

    beforeEach(() => {
        mockBrowserClient = {
            connect: vi.fn(),
            disconnect: vi.fn(),
            getSourceMaps: vi.fn().mockResolvedValue([]),
            getPage: vi.fn(),
            getSession: vi.fn(),
        };

        mockLogger = {
            info: vi.fn(),
            warn: vi.fn(),
            error: vi.fn(),
            debug: vi.fn(),
        };

        discovery = new SourceMapDiscovery(mockBrowserClient, mockLogger, 2);
    });

    it('should discover resources from entry URL', async () => {
        const mockResources = [
            { url: 'https://example.com/script.js', content: 'code', type: 'original', extension: 'js' }
        ];
        vi.mocked(mockBrowserClient.getSourceMaps).mockResolvedValue(mockResources as any);

        const result = await discovery.discover('https://example.com');

        expect(mockBrowserClient.connect).toHaveBeenCalledWith('https://example.com');
        expect(result.resources).toEqual(mockResources);
        expect(result.totalFound).toBe(1);
        expect(mockBrowserClient.disconnect).toHaveBeenCalled();
    });

    it('should handle discovery errors gracefully', async () => {
        vi.mocked(mockBrowserClient.connect).mockRejectedValue(new Error('Connection failed'));

        await expect(discovery.discover('https://example.com')).rejects.toThrow('Discovery process failed');
        expect(mockBrowserClient.disconnect).toHaveBeenCalled();
    });

    it('should stop recursion at max depth', async () => {
        // Mock recursive discovery scenario
        // Depth 0 -> finds script1 -> has sourcemap -> Depth 1
        // Depth 1 -> finds script2 -> has sourcemap -> Depth 2 (STOP)

        const resourcesDepth0 = [
            {
                url: 'https://example.com/script1.js',
                content: '//# sourceMappingURL=script1.js.map',
                type: 'original',
                extension: 'js'
            }
        ];

        const resourcesDepth1 = [
            {
                url: 'https://example.com/script1.js.map',
                content: '{"sources":["script2.js"]}',
                type: 'original',
                extension: 'json'
            }
        ];

        vi.mocked(mockBrowserClient.getSourceMaps)
            .mockResolvedValueOnce(resourcesDepth0 as any)
            .mockResolvedValueOnce(resourcesDepth1 as any);

        await discovery.discover('https://example.com');

        // Should have called getSourceMaps twice (Depth 0 and Depth 1)
        // Depth 2 should be skipped
        expect(mockBrowserClient.getSourceMaps).toHaveBeenCalledTimes(2);
    });

    it('should not visit already visited URLs', async () => {
        const entryUrl = 'https://example.com';
        vi.mocked(mockBrowserClient.getSourceMaps).mockResolvedValue([]);

        await discovery.discover(entryUrl);
        // Call again to trigger visited check
        await discovery.discover(entryUrl);

        expect(mockLogger.debug).toHaveBeenCalledWith('URL already visited', { url: entryUrl });
    });

    it('should handle errors during discovery gracefully', async () => {
        const entryUrl = 'https://example.com';
        vi.mocked(mockBrowserClient.getSourceMaps).mockRejectedValue(new Error('Discovery failed'));

        await discovery.discover(entryUrl);

        expect(mockLogger.warn).toHaveBeenCalledWith('Error discovering URL', expect.any(Object));
    });

    it('should handle invalid sourcemap references', async () => {
        const entryUrl = 'https://example.com';
        vi.mocked(mockBrowserClient.getSourceMaps).mockResolvedValue([
            {
                url: 'https://example.com/script.js',
                content: '//# sourceMappingURL=  ', // Empty URL
                type: 'original',
                sourcePath: 'script.js',
                extension: 'js'
            }
        ]);

        await discovery.discover(entryUrl);
        // Should not throw and should not recurse
        expect(mockBrowserClient.getSourceMaps).toHaveBeenCalledTimes(1);
    });
});
