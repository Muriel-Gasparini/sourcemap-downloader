import type { Page } from "puppeteer-core";
import type { IBypassStrategy } from "../core/interfaces.js";
import type { Logger } from "../core/types.js";

export class CloudflareBypassStrategy implements IBypassStrategy {
    constructor(
        private readonly logger: Logger,
        private readonly headless: boolean
    ) { }

    async execute(page: Page): Promise<void> {
        const pageUrl = page.url();

        if (
            pageUrl.includes("challenges.cloudflare.com") ||
            pageUrl.includes("challenge-platform")
        ) {
            this.logger.warn("Cloudflare challenge detected!");

            if (!this.headless) {
                this.logger.info(
                    "⏳ Browser is visible. Please solve the Cloudflare challenge manually.",
                );
                this.logger.info(
                    "⏳ Waiting up to 60 seconds for you to complete it...",
                );

                for (let i = 0; i < 60; i++) {
                    await new Promise((resolve) => setTimeout(resolve, 1000));
                    const currentUrl = page.url();

                    if (
                        !currentUrl.includes("challenges.cloudflare.com") &&
                        !currentUrl.includes("challenge-platform")
                    ) {
                        this.logger.info("✓ Challenge solved! Continuing...");
                        return;
                    }
                }

                throw new Error(
                    "Timeout waiting for Cloudflare challenge to be solved",
                );
            } else {
                this.logger.warn(
                    "Running in headless mode, waiting 10s for auto-bypass...",
                );
                await new Promise((resolve) => setTimeout(resolve, 10000));

                const finalUrl = page.url();
                if (
                    finalUrl.includes("challenges.cloudflare.com") ||
                    finalUrl.includes("challenge-platform")
                ) {
                    this.logger.error("Failed to bypass Cloudflare in headless mode");
                    this.logger.info(
                        "💡 Solution: Use --headless false to solve manually",
                    );
                    throw new Error(
                        "Cloudflare protection active - use --headless false",
                    );
                }
            }
        }
    }
}
