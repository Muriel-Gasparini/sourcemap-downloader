import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BrowserClient } from './browser-client.js';
import type { IBrowserLauncher, IBypassStrategy, IResourceFetcher, ISourceMapProcessor } from '../core/interfaces.js';
import type { Logger } from '../core/types.js';

describe('BrowserClient', () => {
    let browserClient: BrowserClient;
    let mockLauncher: IBrowserLauncher;
    let mockBypassStrategy: IBypassStrategy;
    let mockResourceFetcher: IResourceFetcher;
    let mockSourceMapProcessor: ISourceMapProcessor;
    let mockLogger: Logger;
    let mockPage: any;
    let mockSession: any;

    beforeEach(() => {
        mockPage = {
            goto: vi.fn().mockResolvedValue(undefined),
            url: vi.fn().mockReturnValue('https://example.com'),
            waitForNetworkIdle: vi.fn().mockResolvedValue(undefined),
            createCDPSession: vi.fn().mockResolvedValue(mockSession),
            close: vi.fn().mockResolvedValue(undefined),
            setUserAgent: vi.fn().mockResolvedValue(undefined),
            setCookie: vi.fn().mockResolvedValue(undefined),
        };

        mockSession = {
            on: vi.fn(),
            send: vi.fn().mockResolvedValue({}),
            detach: vi.fn().mockResolvedValue(undefined),
        };

        mockLauncher = {
            launch: vi.fn().mockResolvedValue({
                browser: {} as any,
                page: mockPage,
                cdpSession: mockSession
            }),
            close: vi.fn().mockResolvedValue(undefined),
        };

        mockBypassStrategy = {
            execute: vi.fn().mockResolvedValue(undefined),
        };

        mockResourceFetcher = {
            fetch: vi.fn().mockResolvedValue('content'),
        };

        mockSourceMapProcessor = {
            processScript: vi.fn().mockResolvedValue(undefined),
            processSourceMap: vi.fn().mockResolvedValue(undefined),
            getProcessedSources: vi.fn().mockReturnValue([]),
        };

        mockLogger = {
            info: vi.fn(),
            warn: vi.fn(),
            error: vi.fn(),
            debug: vi.fn(),
        };

        browserClient = new BrowserClient(
            { headless: true, timeout: 1000, userAgent: 'test' },
            mockLogger,
            mockLauncher,
            mockBypassStrategy,
            mockResourceFetcher,
            mockSourceMapProcessor
        );
    });

    it('should connect successfully', async () => {
        try {
            await browserClient.connect('https://example.com');
        } catch (error: any) {
            console.error('Connection failed with:', error);
            if (error.details) {
                console.error('Error details:', error.details);
            }
            throw error;
        }

        expect(mockLauncher.launch).toHaveBeenCalled();
        expect(mockPage.goto).toHaveBeenCalledWith('https://example.com', expect.any(Object));
        expect(mockBypassStrategy.execute).toHaveBeenCalled();
    });

    it('should setup event listeners on connect', async () => {
        await browserClient.connect('https://example.com');
        expect(mockSession.on).toHaveBeenCalledWith('Debugger.scriptParsed', expect.any(Function));
        expect(mockSession.on).toHaveBeenCalledWith('CSS.styleSheetAdded', expect.any(Function));
    });

    it('should disconnect and cleanup', async () => {
        await browserClient.connect('https://example.com');
        await browserClient.disconnect();

        expect(mockLauncher.close).toHaveBeenCalled();
    });

    it('should return processed sources', async () => {
        await browserClient.connect('https://example.com');
        const sources = await browserClient.getSourceMaps();
        expect(sources).toEqual([]);
    });

    it('should handle connection errors', async () => {
        vi.mocked(mockLauncher.launch).mockRejectedValue(new Error('Connection failed'));

        await expect(browserClient.connect('https://example.com')).rejects.toThrow('Failed to connect to https://example.com');
        expect(mockLogger.error).toHaveBeenCalled();
        expect(mockLauncher.close).toHaveBeenCalled();
    });

    it('should handle network idle timeout', async () => {
        vi.mocked(mockPage.waitForNetworkIdle).mockRejectedValue(new Error('Timeout'));

        await browserClient.connect('https://example.com');

        expect(mockLogger.warn).toHaveBeenCalledWith('Network idle timeout, continuing anyway');
    });

    it('should handle CSS styleSheetAdded events', async () => {
        await browserClient.connect('https://example.com');

        // Get the event handler
        const calls = vi.mocked(mockSession.on).mock.calls;
        const cssHandler = calls.find((call: any[]) => call[0] === 'CSS.styleSheetAdded')?.[1];
        expect(cssHandler).toBeDefined();

        if (cssHandler) {
            await cssHandler({
                header: {
                    styleSheetId: '1',
                    sourceURL: 'https://example.com/style.css',
                    sourceMapURL: 'style.css.map'
                }
            });

            expect(mockSourceMapProcessor.processSourceMap).toHaveBeenCalledWith('style.css.map', 'https://example.com/style.css');
        }
    });

    it('should handle script processing errors in event listener', async () => {
        await browserClient.connect('https://example.com');

        vi.mocked(mockSourceMapProcessor.processScript).mockRejectedValue(new Error('Process failed'));

        const calls = vi.mocked(mockSession.on).mock.calls;
        const scriptHandler = calls.find((call: any[]) => call[0] === 'Debugger.scriptParsed')?.[1];
        expect(scriptHandler).toBeDefined();

        if (scriptHandler) {
            await scriptHandler({
                scriptId: '1',
                url: 'https://example.com/script.js',
                sourceMapURL: 'script.js.map'
            });

            // Should log debug error but not throw
            expect(mockLogger.debug).toHaveBeenCalledWith('Error processing script immediately', expect.any(Object));
        }
    });

    it('should return page via getPage', async () => {
        await browserClient.connect('https://example.com');
        const page = browserClient.getPage();
        expect(page).toBe(mockPage);
    });

    it('should return session via getSession', async () => {
        await browserClient.connect('https://example.com');
        const session = browserClient.getSession();
        expect(session).toBe(mockSession);
    });

    it('should throw error in getSourceMaps if getProcessedSources throws', async () => {
        await browserClient.connect('https://example.com');
        vi.mocked(mockSourceMapProcessor.getProcessedSources).mockImplementation(() => {
            throw new Error('Processing error');
        });

        await expect(browserClient.getSourceMaps()).rejects.toThrow('Failed to retrieve source maps');
    });
});
