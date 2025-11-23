import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ResourceFetcher } from './resource-fetcher.js';
import type { Logger } from '../core/types.js';
import type { Page, CDPSession } from 'puppeteer-core';

describe('ResourceFetcher', () => {
    let fetcher: ResourceFetcher;
    let mockLogger: Logger;
    let mockPage: Page;
    let mockSession: CDPSession;
    let mockScriptsByUrl: Map<string, string>;

    beforeEach(() => {
        mockLogger = {
            info: vi.fn(),
            warn: vi.fn(),
            error: vi.fn(),
            debug: vi.fn(),
        };

        mockPage = {
            evaluate: vi.fn(),
        } as unknown as Page;

        mockSession = {
            send: vi.fn(),
        } as unknown as CDPSession;

        mockScriptsByUrl = new Map();

        fetcher = new ResourceFetcher(mockLogger);
        fetcher.setContext(mockPage, mockSession, mockScriptsByUrl);
    });

    it('should fetch data URIs directly', async () => {
        const dataUrl = 'data:application/json;base64,eyJ2ZXJzaW9uIjozLCJzb3VyY2VzIjpbXX0=';
        const content = await fetcher.fetch(dataUrl);
        expect(content).toBe('{"version":3,"sources":[]}');
    });

    it('should fetch HTTP URLs using page.evaluate', async () => {
        const url = 'https://example.com/script.js';
        vi.mocked(mockPage.evaluate).mockResolvedValue('content');

        const content = await fetcher.fetch(url);
        expect(content).toBe('content');
        expect(mockPage.evaluate).toHaveBeenCalled();
    });

    it('should fallback to CDP if HTTP fetch fails', async () => {
        const url = 'https://example.com/script.js';
        const scriptId = '123';
        mockScriptsByUrl.set(url, scriptId);

        vi.mocked(mockPage.evaluate).mockRejectedValue(new Error('Network error'));
        vi.mocked(mockSession.send).mockResolvedValue({ scriptSource: 'cdp content' });

        const content = await fetcher.fetch(url);
        expect(content).toBe('cdp content');
        expect(mockSession.send).toHaveBeenCalledWith('Debugger.getScriptSource', { scriptId });
    });

    it('should return null if both methods fail', async () => {
        const url = 'https://example.com/script.js';
        vi.mocked(mockPage.evaluate).mockRejectedValue(new Error('Network error'));
        // No script ID mapping, so CDP fetch won't be attempted

        const content = await fetcher.fetch(url);
        expect(content).toBeNull();
    });

    it('should handle data URI decoding errors', async () => {
        // Mock Buffer.from to throw, or just rely on invalid base64? 
        // Node's Buffer.from might not throw on invalid base64, it might just produce garbage.
        // Let's force an error by mocking if possible, or just passing something that causes toString to fail?
        // Actually, the code splits by comma. If no comma, it might fail?
        // The code is: const base64Data = url.split(",")[1];
        // If url is "data:foo", split gives ["data:foo"]. [1] is undefined.
        // Buffer.from(undefined) might throw or return empty.

        const content = await fetcher.fetch('data:invalid');
        expect(content).toBeNull();
        expect(mockLogger.debug).toHaveBeenCalledWith('Failed to decode data URI', expect.any(Object));
    });

    it('should throw if context is not set for non-data URLs', async () => {
        const newFetcher = new ResourceFetcher(mockLogger);
        await expect(newFetcher.fetch('https://example.com')).rejects.toThrow('Context not set');
    });

    it('should handle CDP fetch errors', async () => {
        const url = 'https://example.com/script.js';
        const scriptId = '123';
        mockScriptsByUrl.set(url, scriptId);

        vi.mocked(mockPage.evaluate).mockRejectedValue(new Error('Network error'));
        vi.mocked(mockSession.send).mockRejectedValue(new Error('CDP error'));

        const content = await fetcher.fetch(url);
        expect(content).toBeNull();
        expect(mockLogger.debug).toHaveBeenCalledWith('Failed to fetch source via CDP', expect.any(Object));
    });
});
