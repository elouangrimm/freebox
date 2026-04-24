const http = require('http');
const path = require('path');
const fs = require('fs');

const PORT = 3000;
const FREEBOX_URL = 'http://mafreebox.freebox.fr';

const MIME_TYPES = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'text/javascript',
    '.svg': 'image/svg+xml'
};

const server = http.createServer((req, res) => {
    // Add CORS headers for everything
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Fbx-App-Auth');

    // Handle preflight requests
    if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
    }

    // Proxy /api requests to the Freebox
    if (req.url.startsWith('/api/')) {
        const options = {
            hostname: 'mafreebox.freebox.fr',
            port: 80,
            path: req.url,
            method: req.method,
            headers: { ...req.headers }
        };

        // Remove problematic headers that might interfere with the proxying
        delete options.headers.host;
        delete options.headers.connection;
        delete options.headers.referer;

        const proxyReq = http.request(options, (proxyRes) => {
            res.writeHead(proxyRes.statusCode, proxyRes.headers);
            proxyRes.pipe(res, { end: true });
        });

        proxyReq.on('error', (err) => {
            console.error('Proxy Error:', err);
            res.writeHead(500);
            res.end(JSON.stringify({ success: false, error: 'Proxy implementation error' }));
        });

        // Pipe the client request body to the proxy request
        req.pipe(proxyReq, { end: true });
        return;
    }

    // Serve static files
    let filePath = '.' + req.url;
    if (filePath === './') {
        filePath = './index.html';
    }

    const extname = String(path.extname(filePath)).toLowerCase();
    const contentType = MIME_TYPES[extname] || 'application/octet-stream';

    fs.readFile(filePath, (error, content) => {
        if (error) {
            if (error.code === 'ENOENT') {
                res.writeHead(404);
                res.end('404 Not Found');
            } else {
                res.writeHead(500);
                res.end('500 Internal Server Error: ' + error.code);
            }
        } else {
            res.writeHead(200, { 'Content-Type': contentType });
            res.end(content, 'utf-8');
        }
    });
});

server.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}/`);
    console.log(`Proxying /api to ${FREEBOX_URL}/api`);
});