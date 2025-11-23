import { describe, it, expect } from 'vitest';
import { PathSanitizer } from './path-sanitizer.js';
import { ValidationError } from '../core/errors.js';

describe('PathSanitizer', () => {
    const sanitizer = new PathSanitizer();

    describe('sanitize', () => {
        it('should remove webpack:// prefix', () => {
            expect(sanitizer.sanitize('webpack://src/index.js')).toBe('src/index.js');
        });

        it('should replace forbidden characters', () => {
            expect(sanitizer.sanitize('file:name?.js')).toBe('file_name_.js');
        });

        it('should prevent path traversal', () => {
            expect(sanitizer.sanitize('../../../etc/passwd')).toBe('etc/passwd');
        });

        it('should normalize slashes', () => {
            expect(sanitizer.sanitize('path\\to\\file.js')).toBe('path/to/file.js');
        });

        it('should truncate long paths', () => {
            const longName = 'a'.repeat(300) + '.js';
            const sanitized = sanitizer.sanitize(longName);
            expect(sanitized.length).toBeLessThanOrEqual(255);
            expect(sanitized.endsWith('.js')).toBe(true);
        });
    });

    describe('validate', () => {
        it('should return true for valid paths', () => {
            expect(sanitizer.validate('src/index.js')).toBe(true);
        });

        it('should return false for empty paths', () => {
            expect(sanitizer.validate('')).toBe(false);
            expect(sanitizer.validate('   ')).toBe(false);
        });

        it('should return false for paths with traversal', () => {
            expect(sanitizer.validate('../src/index.js')).toBe(false);
        });

        it('should return false for paths with forbidden characters', () => {
            expect(sanitizer.validate('file?.js')).toBe(false);
        });
    });

    describe('validateAndSanitize', () => {
        it('should return sanitized path for valid input', () => {
            expect(sanitizer.validateAndSanitize('webpack://src/index.js')).toBe('src/index.js');
        });

        it('should throw ValidationError for empty input', () => {
            expect(() => sanitizer.validateAndSanitize('')).toThrow(ValidationError);
        });

        it('should throw ValidationError for null bytes', () => {
            expect(() => sanitizer.validateAndSanitize('file\0.js')).toThrow(ValidationError);
        });
    });
});
