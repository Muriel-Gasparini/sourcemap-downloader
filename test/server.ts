import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 3000;

const server = http.createServer((req, res) => {
    const filePath = path.join(__dirname, 'fixtures', req.url === '/' ? 'index.html' : req.url!);

    fs.readFile(filePath, (err, content) => {
        if (err) {
            res.writeHead(404);
            res.end('Not found');
            return;
        }

        const ext = path.extname(filePath);
        let contentType = 'text/html';
        if (ext === '.js') contentType = 'application/javascript';
        if (ext === '.map') contentType = 'application/json';

        res.writeHead(200, { 'Content-Type': contentType });
        res.end(content);
    });
});

export function startServer(port = 0): Promise<{ server: http.Server; port: number }> {
    return new Promise((resolve) => {
        server.listen(port, () => {
            const address = server.address();
            const actualPort = typeof address === 'object' && address ? address.port : port;
            console.log(`Test server running on port ${actualPort}`);
            resolve({ server, port: actualPort });
        });
    });
}

export function stopServer(srv: http.Server): Promise<void> {
    return new Promise((resolve) => {
        srv.close(() => resolve());
    });
}
