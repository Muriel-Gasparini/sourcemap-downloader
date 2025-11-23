import type { Page, CDPSession } from "puppeteer-core";
import type {
  IBrowserClient,
  IBrowserLauncher,
  IBypassStrategy,
  IResourceFetcher,
  ISourceMapProcessor,
  DebuggerScript,
} from "../core/interfaces.js";
import type { SourceMapResource, CDPConfig, Logger } from "../core/types.js";
import { CDPConnectionError } from "../core/errors.js";
import { ResourceFetcher } from "./resource-fetcher.js";

export class BrowserClient implements IBrowserClient {
  private page: Page | null = null;
  private cdpSession: CDPSession | null = null;
  private scripts: Map<string, DebuggerScript> = new Map();
  private scriptsByUrl: Map<string, string> = new Map();

  constructor(
    private readonly config: CDPConfig,
    private readonly logger: Logger,
    private readonly launcher: IBrowserLauncher,
    private readonly bypassStrategy: IBypassStrategy,
    private readonly resourceFetcher: IResourceFetcher,
    private readonly sourceMapProcessor: ISourceMapProcessor,
  ) { }

  async connect(url: string): Promise<void> {
    try {
      const { page, cdpSession } = await this.launcher.launch(this.config);
      this.page = page;
      this.cdpSession = cdpSession;

      // Initialize ResourceFetcher context
      if (this.resourceFetcher instanceof ResourceFetcher) {
        this.resourceFetcher.setContext(this.page, this.cdpSession, this.scriptsByUrl);
      }

      this.setupEventListeners();

      this.logger.info("Navigating to target URL", { url });
      await this.page.goto(url, {
        waitUntil: "domcontentloaded",
        timeout: this.config.timeout,
      });

      const pageUrl = this.page.url();
      this.logger.info("Page URL after navigation", { url: pageUrl });

      await this.bypassStrategy.execute(this.page);

      await this.page.waitForNetworkIdle({ timeout: 15000 }).catch(() => {
        this.logger.warn("Network idle timeout, continuing anyway");
      });

      await new Promise((resolve) => setTimeout(resolve, 3000));

      this.logger.info("Successfully connected to page", {
        totalScripts: this.scripts.size,
        webpackScripts: Array.from(this.scripts.values()).filter((s) =>
          s.url?.startsWith("webpack://"),
        ).length,
      });
    } catch (error) {
      this.logger.error("Connection error details", {
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      });
      await this.disconnect();
      throw new CDPConnectionError(`Failed to connect to ${url}`, {
        originalError: error instanceof Error ? error.message : String(error),
        url,
      });
    }
  }

  private setupEventListeners(): void {
    if (!this.cdpSession) return;

    this.cdpSession.on(
      "Debugger.scriptParsed",
      async (params: DebuggerScript) => {
        this.scripts.set(params.scriptId, params);
        if (params.url) {
          this.scriptsByUrl.set(params.url, params.scriptId);
        }

        this.logger.debug("Script parsed", {
          scriptId: params.scriptId,
          url: params.url?.substring(0, 100),
          hasSourceMap: !!params.sourceMapURL,
          sourceMapURL: params.sourceMapURL?.substring(0, 100),
        });

        if (params.sourceMapURL && params.url) {
          this.sourceMapProcessor.processScript(params).catch((err) => {
            this.logger.debug("Error processing script immediately", {
              error: err instanceof Error ? err.message : String(err),
            });
          });
        }
      },
    );

    this.cdpSession.on("CSS.styleSheetAdded", async (params: { header: { styleSheetId: string; sourceURL?: string; sourceMapURL?: string } }) => {
      this.logger.debug("CSS stylesheet added", {
        styleSheetId: params.header.styleSheetId,
        sourceURL: params.header.sourceURL,
        sourceMapURL: params.header.sourceMapURL,
      });

      if (params.header.sourceMapURL && params.header.sourceURL) {
        await this.sourceMapProcessor.processSourceMap(params.header.sourceMapURL, params.header.sourceURL).catch((err) => {
          this.logger.debug("Error processing CSS sourcemap", {
            error: err instanceof Error ? err.message : String(err),
          });
        });
      }
    });
  }

  async getSourceMaps(): Promise<SourceMapResource[]> {
    if (!this.page || !this.cdpSession) {
      throw new CDPConnectionError("Browser not connected");
    }

    try {
      const processedSources = this.sourceMapProcessor.getProcessedSources();
      this.logger.info("Sources retrieved", {
        total: processedSources.length,
        webpack: processedSources.filter((s) =>
          s.url.startsWith("webpack://"),
        ).length,
        http: processedSources.filter((s) => s.url.startsWith("http"))
          .length,
      });

      return processedSources;
    } catch (error) {
      throw new CDPConnectionError("Failed to retrieve source maps", {
        originalError: error instanceof Error ? error.message : String(error),
      });
    }
  }

  getPage(): Page | null {
    return this.page;
  }

  getSession(): CDPSession | null {
    return this.cdpSession;
  }

  async disconnect(): Promise<void> {
    await this.launcher.close();
    this.scripts.clear();
    this.scriptsByUrl.clear();
    this.page = null;
    this.cdpSession = null;
  }
}
