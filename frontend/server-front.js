const http = require('http');
const fs = require('fs');
const path = require('path');

const FRONT_PORT = 8080;
const API_HOST = 'localhost';
const API_PORT = 3333;

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
};

const server = http.createServer((req, res) => {
    // Proxy para a API sem precisar alterar CORS no backend
    if (req.url === '/api' || req.url.startsWith('/api/')) {
        const targetPath = req.url.slice(4) || '/';

        const proxyReq = http.request(
            {
                hostname: API_HOST,
                port: API_PORT,
                path: targetPath,
                method: req.method,
                headers: {
                    ...req.headers,
                    host: `${API_HOST}:${API_PORT}`,
                },
            },
            (proxyRes) => {
                res.writeHead(proxyRes.statusCode, proxyRes.headers);
                proxyRes.pipe(res);
            }
        );

        proxyReq.on('error', () => {
            res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
                JSON.stringify({
                    message: 'Não foi possível conectar na API (porta 3333). Verifique se o backend está rodando.',
                })
            );
        });

        req.pipe(proxyReq);
        return;
    }

    // Arquivos estáticos do frontend
    const cleanUrl = req.url.split('?')[0];
    const fileName = cleanUrl === '/' ? 'index.html' : cleanUrl.replace(/^\/+/, '');
    const filePath = path.join(__dirname, path.basename(fileName));
    const ext = path.extname(filePath);

    fs.readFile(filePath, (err, content) => {
        if (err) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('404 - Arquivo não encontrado');
            return;
        }

        res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'text/plain; charset=utf-8' });
        res.end(content);
    });
});

server.listen(FRONT_PORT, () => {
    console.log(`Frontend rodando em http://localhost:${FRONT_PORT}`);
});
