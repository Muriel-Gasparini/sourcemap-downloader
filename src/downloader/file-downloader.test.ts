import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { FileDownloader } from './file-downloader.js';
import type { Logger } from '../core/types.js';
import * as fs from 'fs/promises';

// Mock fs/promises
vi.mock('fs/promises', () => ({
    mkdir: vi.fn(),
    writeFile: vi.fn(),
    access: vi.fn().mockRejectedValue(new Error('ENOENT')),
    constants: { F_OK: 0 }
}));

describe('FileDownloader', () => {
    let downloader: FileDownloader;
    let mockLogger: Logger;

    beforeEach(() => {
        mockLogger = {
            info: vi.fn(),
            warn: vi.fn(),
            error: vi.fn(),
            debug: vi.fn(),
        };

        downloader = new FileDownloader(mockLogger);
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    it('should download files successfully', async () => {
        const resources = [
            { url: 'https://example.com/script.js', content: 'code', type: 'original', extension: 'js' }
        ];

        await downloader.download(resources as any, {
            outputDir: './dist',
            preserveStructure: true,
            overwrite: false
        });

        expect(fs.mkdir).toHaveBeenCalled();
        expect(fs.writeFile).toHaveBeenCalled();
    });

    it('should skip existing files if overwrite is false', async () => {
        vi.mocked(fs.access).mockResolvedValue(undefined); // File exists

        const resources = [
            { url: 'https://example.com/script.js', content: 'code', type: 'original', extension: 'js' }
        ];

        await downloader.download(resources as any, {
            outputDir: './dist',
            preserveStructure: true,
            overwrite: false
        });

        expect(fs.writeFile).not.toHaveBeenCalled();
    });

    it('should overwrite existing files if overwrite is true', async () => {
        vi.mocked(fs.access).mockResolvedValue(undefined); // File exists

        const resources = [
            { url: 'https://example.com/script.js', content: 'code', type: 'original', extension: 'js' }
        ];

        await downloader.download(resources as any, {
            outputDir: './dist',
            preserveStructure: true,
            overwrite: true
        });

        expect(fs.writeFile).toHaveBeenCalled();
    });
});
