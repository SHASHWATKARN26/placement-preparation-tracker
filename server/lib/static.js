import fs from 'node:fs/promises';
import path from 'node:path';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.woff': 'font/woff', '.png': 'image/png', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8',
};

/** Serves files from publicDir; unknown extensionless paths get the app shell for client-side routing. */
export function createStaticHandler(publicDir) {
  return async (req, res, pathname) => {
    let decoded;
    try { decoded = decodeURIComponent(pathname); } catch { decoded = '/'; }
    let file = path.join(publicDir, path.normalize(decoded));
    const inside = file === publicDir || file.startsWith(publicDir + path.sep);
    if (!inside || decoded.includes('\0')) return send404(res);
    if (path.extname(file) === '') file = path.join(publicDir, 'index.html');

    let stat;
    try { stat = await fs.stat(file); } catch { return send404(res); }
    if (!stat.isFile()) return send404(res);

    const etag = `"${stat.size.toString(16)}-${Math.trunc(stat.mtimeMs).toString(16)}"`;
    res.setHeader('ETag', etag);
    res.setHeader('Cache-Control', path.extname(file) === '.woff' ? 'public, max-age=31536000' : 'no-cache');
    if (req.headers['if-none-match'] === etag) { res.writeHead(304).end(); return; }
    res.setHeader('Content-Type', TYPES[path.extname(file)] ?? 'application/octet-stream');
    res.setHeader('Content-Length', stat.size);
    res.writeHead(200);
    res.end(req.method === 'HEAD' ? undefined : await fs.readFile(file));
  };
}

function send404(res) {
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
}
