/**
 * Resolves a relative URL against a base URL.
 * Handles data URIs and absolute URLs correctly.
 * 
 * @param relativeUrl The relative URL to resolve
 * @param baseUrl The base URL to resolve against
 * @returns The resolved absolute URL
 */
export function resolveUrl(relativeUrl: string, baseUrl: string): string {
    if (
        relativeUrl.startsWith("http://") ||
        relativeUrl.startsWith("https://") ||
        relativeUrl.startsWith("data:")
    ) {
        return relativeUrl;
    }

    try {
        const base = new URL(baseUrl);
        const resolved = new URL(relativeUrl, base.origin + base.pathname);
        return resolved.href;
    } catch {
        return relativeUrl;
    }
}
