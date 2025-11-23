import { describe, it, expect } from 'vitest';
import { resolveUrl } from './utils.js';
import { CDPConnectionError, DiscoveryError, FileSystemError } from './errors.js';

describe('utils', () => {
    it('should resolve absolute URLs', () => {
        const result = resolveUrl('https://example.com/file.js', 'https://base.com');
        expect(result).toBe('https://example.com/file.js');
    });

    it('should resolve relative URLs', () => {
        const result = resolveUrl('./file.js', 'https://example.com/base/');
        expect(result).toBe('https://example.com/base/file.js');
    });

    it('should resolve protocol-relative URLs', () => {
        const result = resolveUrl('//cdn.example.com/file.js', 'https://example.com');
        expect(result).toBe('https://cdn.example.com/file.js');
    });

    it('should handle malformed URLs gracefully', () => {
        const result = resolveUrl('file.js', 'not-a-url');
        expect(result).toContain('file.js');
    });
});

describe('errors', () => {
    it('should create CDPConnectionError with details', () => {
        const error = new CDPConnectionError('Connection failed', {
            url: 'https://example.com',
            originalError: 'Network error'
        });

        expect(error.message).toBe('Connection failed');
        expect(error.details).toEqual({
            url: 'https://example.com',
            originalError: 'Network error'
        });
    });

    it('should create DiscoveryError with details', () => {
        const error = new DiscoveryError('Discovery failed', {
            entryUrl: 'https://example.com',
            originalError: 'Timeout'
        });

        expect(error.message).toBe('Discovery failed');
        expect(error.details).toEqual({
            entryUrl: 'https://example.com',
            originalError: 'Timeout'
        });
    });

    it('should create FileSystemError with details', () => {
        const error = new FileSystemError('Write failed', {
            filePath: '/path/to/file',
            originalError: 'Permission denied'
        });

        expect(error.message).toBe('Write failed');
        expect(error.details).toEqual({
            filePath: '/path/to/file',
            originalError: 'Permission denied'
        });
    });
});
