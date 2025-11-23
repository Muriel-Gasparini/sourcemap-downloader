import puppeteer, {
    type Browser,
    type Page,
    type CDPSession,
} from "puppeteer-core";
import puppeteerExtra from "puppeteer-extra";
import StealthPlugin from "puppeteer-extra-plugin-stealth";
import RecaptchaPlugin from "puppeteer-extra-plugin-recaptcha";
import * as chromeLauncher from "chrome-launcher";
import type { IBrowserLauncher } from "../core/interfaces.js";
import type { CDPConfig, Logger } from "../core/types.js";
import { CDPConnectionError } from "../core/errors.js";
import { existsSync } from "fs";

puppeteerExtra.use(StealthPlugin());
puppeteerExtra.use(RecaptchaPlugin());

export class BrowserLauncher implements IBrowserLauncher {
    private chrome: chromeLauncher.LaunchedChrome | null = null;
    private browser: Browser | null = null;

    constructor(private readonly logger: Logger) { }

    async launch(config: CDPConfig): Promise<{ browser: Browser; page: Page; cdpSession: CDPSession }> {
        try {
            this.logger.info("Launching Chrome instance", {
                headless: config.headless,
            });

            let browser: Browser;
            let page: Page;

            if (config.headless) {
                this.chrome = await chromeLauncher.launch({
                    chromeFlags: [
                        "--headless=new",
                        "--disable-gpu",
                        "--no-sandbox",
                        "--disable-dev-shm-usage",
                        "--disable-setuid-sandbox",
                        "--disable-blink-features=AutomationControlled",
                    ],
                });

                const response = await fetch(
                    `http://localhost:${this.chrome.port}/json/version`,
                );
                const versionInfo = (await response.json()) as {
                    webSocketDebuggerUrl: string;
                };
                const browserWSEndpoint = versionInfo.webSocketDebuggerUrl;

                this.logger.debug("Connecting to Chrome via CDP", {
                    endpoint: browserWSEndpoint,
                });

                browser = await puppeteer.connect({
                    browserWSEndpoint,
                });

                page = await browser.newPage();
            } else {
                this.logger.info("Launching visible browser with puppeteer-extra");

                const chromePaths = [
                    "/usr/bin/google-chrome",
                    "/usr/bin/chromium-browser",
                    "/usr/bin/chromium",
                    "/snap/bin/chromium",
                    process.env.CHROME_PATH,
                ].filter(Boolean) as string[];

                let executablePath: string | undefined;

                for (const path of chromePaths) {
                    if (existsSync(path)) {
                        executablePath = path;
                        this.logger.debug("Found Chrome at", { path });
                        break;
                    }
                }

                browser = (await puppeteerExtra.launch({
                    headless: false,
                    executablePath,
                    args: [
                        "--no-sandbox",
                        "--disable-setuid-sandbox",
                        "--disable-blink-features=AutomationControlled",
                        "--window-size=1920,1080",
                    ],
                })) as unknown as Browser;

                page = await browser.newPage();
            }

            this.browser = browser;

            if (config.userAgent) {
                await page.setUserAgent(config.userAgent);
            }

            if (config.cookies && config.cookies.length > 0) {
                await page.setCookie(...config.cookies);
                this.logger.debug("Cookies set", { count: config.cookies.length });
            }

            const cdpSession = await page.createCDPSession();

            await cdpSession.send("Debugger.enable");
            await cdpSession.send("Debugger.setSkipAllPauses", { skip: true });
            await cdpSession.send("DOM.enable");
            await cdpSession.send("CSS.enable");

            return { browser, page, cdpSession };
        } catch (error) {
            await this.close();
            throw new CDPConnectionError("Failed to launch browser", {
                originalError: error instanceof Error ? error.message : String(error),
            });
        }
    }

    async close(): Promise<void> {
        try {
            if (this.browser) {
                if (this.chrome) {
                    await this.browser.disconnect();
                } else {
                    await this.browser.close();
                }
                this.browser = null;
            }

            if (this.chrome) {
                await this.chrome.kill();
                this.chrome = null;
            }
        } catch (error) {
            this.logger.warn("Error closing browser", {
                error: error instanceof Error ? error.message : String(error),
            });
        }
    }
}
