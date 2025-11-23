import type { ISourceMapProcessor, IResourceFetcher, DebuggerScript } from "../core/interfaces.js";
import type { SourceMapResource, Logger } from "../core/types.js";
import { resolveUrl } from "../core/utils.js";

interface SourceMap {
    version: number;
    sources: string[];
    sourcesContent?: string[];
    names?: string[];
    mappings: string;
    file?: string;
}

export class SourceMapProcessor implements ISourceMapProcessor {
    private processedSources: SourceMapResource[] = [];
    private processedUrls: Set<string> = new Set();

    constructor(
        private readonly logger: Logger,
        private readonly resourceFetcher: IResourceFetcher
    ) { }

    async processScript(script: DebuggerScript): Promise<void> {
        if (this.processedUrls.has(script.url)) {
            return;
        }

        this.processedUrls.add(script.url);

        try {
            let scriptSource: string | null = null;

            // Optimization: Only fetch if we need it (webpack or sourceMapURL present)
            if (script.url.startsWith("webpack://") || script.sourceMapURL) {
                scriptSource = await this.resourceFetcher.fetch(script.url);
            }

            if (script.url.startsWith("webpack://") && scriptSource) {
                const cleanPath = script.url.replace(/^webpack:\/\/[^/]+\//, "");
                const extension = this.extractExtension(cleanPath);

                this.processedSources.push({
                    url: script.url,
                    content: scriptSource,
                    type: "original",
                    sourcePath: cleanPath,
                    extension,
                });

                this.logger.debug("Added webpack source (immediate)", {
                    url: script.url,
                    extension,
                });
            }

            if (script.sourceMapURL && scriptSource) {
                await this.processSourceMap(script.sourceMapURL, script.url);
            }
        } catch (error) {
            this.logger.debug("Failed to process script", {
                scriptId: script.scriptId,
                url: script.url,
                error: error instanceof Error ? error.message : String(error),
            });
        }
    }

    async processSourceMap(sourceMapUrl: string, baseUrl: string): Promise<void> {
        try {
            const resolvedSourceMapUrl = resolveUrl(sourceMapUrl, baseUrl);
            const sourceMapContent = await this.resourceFetcher.fetch(resolvedSourceMapUrl);

            if (!sourceMapContent) {
                this.logger.debug("Could not fetch sourcemap", {
                    baseUrl,
                    sourceMapUrl,
                });
                return;
            }

            const sourceMap = JSON.parse(sourceMapContent) as SourceMap;

            if (sourceMap.sources && sourceMap.sourcesContent) {
                for (let i = 0; i < sourceMap.sources.length; i++) {
                    const sourcePath = sourceMap.sources[i];
                    const sourceContent = sourceMap.sourcesContent[i];

                    if (sourceContent) {
                        const normalizedPath = sourcePath.startsWith("webpack://")
                            ? sourcePath
                            : `webpack://${sourcePath}`;

                        const cleanPath = sourcePath.replace(/^webpack:\/\/[^/]+\//, "");
                        const extension = this.extractExtension(sourcePath);

                        this.processedSources.push({
                            url: normalizedPath,
                            content: sourceContent,
                            type: "original",
                            sourcePath: cleanPath,
                            extension,
                        });

                        this.logger.debug("Extracted source from sourcemap", {
                            path: sourcePath,
                            extension,
                        });
                    }
                }
            }

            if (sourceMap.sources) {
                for (let i = 0; i < sourceMap.sources.length; i++) {
                    const sourcePath = sourceMap.sources[i];

                    if (sourceMap.sourcesContent && sourceMap.sourcesContent[i]) {
                        continue;
                    }

                    const normalizedPath = sourcePath.startsWith("webpack://")
                        ? sourcePath
                        : `webpack://${sourcePath}`;

                    if (this.processedUrls.has(normalizedPath)) {
                        continue;
                    }

                    const sourceContent = await this.resourceFetcher.fetch(normalizedPath);

                    if (sourceContent) {
                        this.processedUrls.add(normalizedPath);

                        const cleanPath = sourcePath.replace(
                            /^(webpack:\/\/[^/]+\/|https?:\/\/[^/]+\/)/,
                            "",
                        );
                        const extension = this.extractExtension(sourcePath);

                        this.processedSources.push({
                            url: normalizedPath,
                            content: sourceContent,
                            type: "original",
                            sourcePath: cleanPath,
                            extension,
                        });

                        this.logger.debug("Downloaded source without sourcesContent", {
                            path: sourcePath,
                            extension,
                        });
                    }
                }
            }
        } catch (error) {
            this.logger.debug("Failed to process sourcemap", {
                baseUrl,
                sourceMapUrl,
                error: error instanceof Error ? error.message : String(error),
            });
        }
    }

    getProcessedSources(): SourceMapResource[] {
        return this.processedSources;
    }

    private extractExtension(filePath: string): string {
        const match = filePath.match(/\.([a-zA-Z0-9]+)(\?.*)?$/);
        if (match && match[1]) {
            const ext = match[1].toLowerCase();
            if (
                [
                    "js",
                    "ts",
                    "jsx",
                    "tsx",
                    "css",
                    "scss",
                    "sass",
                    "less",
                    "json",
                    "vue",
                    "svelte",
                ].includes(ext)
            ) {
                return ext;
            }
        }
        return "js";
    }
}
