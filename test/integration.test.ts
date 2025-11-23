import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { startServer, stopServer } from './server.js';
import { exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs/promises';
import path from 'path';
import type { Server } from 'http';

const execAsync = promisify(exec);

describe('Integration Test', () => {
    let server: Server;
    let port: number;
    const outputDir = 'test/downloads';

    beforeAll(async () => {
        const result = await startServer();
        server = result.server;
        port = result.port;
    });

    afterAll(async () => {
        await stopServer(server);
        await fs.rm(outputDir, { recursive: true, force: true });
    });

    it('should download sourcemaps from local server', async () => {
        // Run the CLI tool
        const command = `npx tsx src/index.ts http://localhost:${port} --output ${outputDir} --headless true`;

        try {
            const { stdout, stderr } = await execAsync(command);
            console.log('CLI Output:', stdout);
            if (stderr) console.error('CLI Error:', stderr);
        } catch (error: any) {
            console.error('Execution failed:', error.stdout, error.stderr);
            throw error;
        }

        // Verify files
        const scriptPath = path.join(outputDir, 'script.ts'); // The source file from the map

        // Check if directory exists
        const dirExists = await fs.access(outputDir).then(() => true).catch(() => false);
        expect(dirExists).toBe(true);

        // Check if source file was downloaded
        // The map says "sources": ["script.ts"], so it should download script.ts
        // Wait, the map content I created:
        // "sources": ["script.ts"],
        // "sourcesContent": ["console.log('Hello World');"]

        // So it should extract script.ts from sourcesContent.

        const fileExists = await fs.access(scriptPath).then(() => true).catch(() => false);
        expect(fileExists).toBe(true);

        const content = await fs.readFile(scriptPath, 'utf-8');
        expect(content).toContain("console.log('Hello World');");
    }, 30000);
});
