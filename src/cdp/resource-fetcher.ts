import type { Page, CDPSession } from "puppeteer-core";
import type { IResourceFetcher } from "../core/interfaces.js";
import type { Logger } from "../core/types.js";

export class ResourceFetcher implements IResourceFetcher {
    private page: Page | null = null;
    private cdpSession: CDPSession | null = null;
    private scriptsByUrl: Map<string, string> = new Map();

    constructor(private readonly logger: Logger) { }

    setContext(page: Page, cdpSession: CDPSession, scriptsByUrl: Map<string, string>) {
        this.page = page;
        this.cdpSession = cdpSession;
        this.scriptsByUrl = scriptsByUrl;
    }

    async fetch(url: string): Promise<string | null> {
        // Handle data URIs
        if (url.startsWith("data:")) {
            try {
                const base64Data = url.split(",")[1];
                return Buffer.from(base64Data, "base64").toString("utf-8");
            } catch (error) {
                this.logger.debug("Failed to decode data URI", {
                    error: error instanceof Error ? error.message : String(error),
                });
                return null;
            }
        }

        if (!this.page) {
            throw new Error("Context not set in ResourceFetcher");
        }

        // Try HTTP/HTTPS via Page context first
        if (url.startsWith("http://") || url.startsWith("https://")) {
            try {
                const result = await this.page.evaluate(async (targetUrl: string) => {
                    try {
                        const response = await fetch(targetUrl);
                        if (!response.ok) return null;
                        return await response.text();
                    } catch {
                        return null;
                    }
                }, url);

                if (result) return result;
                // If result is null, fall through to CDP
            } catch (error) {
                this.logger.debug("Failed to download HTTP source, attempting fallback", {
                    url,
                    error: error instanceof Error ? error.message : String(error),
                });
                // Continue to CDP fallback
            }
        }

        // Try CDP for webpack/internal scripts
        if (this.cdpSession) {
            const scriptId = this.scriptsByUrl.get(url);
            if (scriptId) {
                try {
                    const result = await this.cdpSession.send("Debugger.getScriptSource", {
                        scriptId,
                    });
                    return result.scriptSource;
                } catch (error) {
                    this.logger.debug("Failed to fetch source via CDP", {
                        url,
                        error: error instanceof Error ? error.message : String(error),
                    });
                }
            }
        }

        return null;
    }
}
