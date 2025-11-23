import { posix } from 'path';
import type { IPathSanitizer } from '../core/interfaces.js';
import { FORBIDDEN_PATH_CHARS, PATH_TRAVERSAL } from '../core/constants.js';
import { ValidationError } from '../core/errors.js';

export class PathSanitizer implements IPathSanitizer {
  sanitize(inputPath: string): string {
    let sanitized = inputPath;

    if (sanitized.startsWith('webpack://')) {
      sanitized = sanitized.replace('webpack://', '');
    }

    sanitized = sanitized.replace(FORBIDDEN_PATH_CHARS, '_');
    sanitized = sanitized.replace(PATH_TRAVERSAL, '');

    sanitized = sanitized.replace(/^\/+/, '');
    sanitized = sanitized.replace(/\\/g, '/');

    const segments = sanitized.split('/').filter(Boolean);
    sanitized = posix.join(...segments);

    if (sanitized.length > 255) {
      const ext = posix.extname(sanitized);
      const base = posix.basename(sanitized, ext);
      const dir = posix.dirname(sanitized);

      const truncatedBase = base.substring(0, 200);
      sanitized = posix.join(dir, truncatedBase + ext);
    }

    return sanitized;
  }

  validate(path: string): boolean {
    if (!path || path.trim().length === 0) {
      return false;
    }

    if (PATH_TRAVERSAL.test(path)) {
      return false;
    }

    if (FORBIDDEN_PATH_CHARS.test(path)) {
      return false;
    }

    if (path.includes('\0')) {
      return false;
    }

    return true;
  }

  validateAndSanitize(inputPath: string): string {
    if (!inputPath || inputPath.trim().length === 0) {
      throw new ValidationError('Empty path detected', { path: inputPath });
    }

    if (inputPath.includes('\0')) {
      throw new ValidationError('Null byte in path detected', { path: inputPath });
    }

    const sanitized = this.sanitize(inputPath);

    if (!sanitized || sanitized.trim().length === 0) {
      throw new ValidationError('Path sanitization resulted in empty path', { path: inputPath });
    }

    return sanitized;
  }
}
