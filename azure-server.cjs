// Petit serveur statique pour Azure App Service (aucune dépendance)
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const PORT = process.env.PORT || 8080;

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.pdf': 'application/pdf',
};

// En-têtes de sécurité générés par BentoPDF (premier bloc « /* » de _headers)
const HEADERS = {};
try {
  const lines = fs.readFileSync(path.join(ROOT, '_headers'), 'utf8').split(/\r?\n/);
  for (const line of lines.slice(1)) {
    if (!line.startsWith('  ')) break;
    const i = line.indexOf(':');
    HEADERS[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
} catch {
  console.warn('_headers introuvable');
}

const isFile = (f) => {
  try {
    return fs.statSync(f).isFile();
  } catch {
    return false;
  }
};

// /fr -> fr/index.html, /merge-pdf -> merge-pdf.html
function findFile(pathname) {
  const base = path.join(ROOT, pathname);
  if (base !== ROOT && !base.startsWith(ROOT + path.sep)) return null;
  if (base === __filename) return null;
  const clean = base.replace(/[\\/]+$/, '');
  return [base, clean + '.html', path.join(clean, 'index.html')].find(isFile) || null;
}

http
  .createServer((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405);
      return res.end();
    }

    let pathname;
    try {
      pathname = decodeURIComponent(req.url.split('?')[0]);
      if (pathname.includes('\0')) throw new Error('null byte');
    } catch {
      res.writeHead(400);
      return res.end('400');
    }

    let status = 200;
    let file = findFile(pathname);
    if (!file) {
      status = 404;
      file = path.join(ROOT, '404.html');
      if (!isFile(file)) {
        res.writeHead(404);
        return res.end('404');
      }
    }

    const headers = { ...HEADERS };
    let name = file;
    // LibreOffice est livré déjà compressé
    if (/soffice\.(wasm|data)\.gz$/.test(file)) {
      headers['Content-Encoding'] = 'gzip';
      name = file.slice(0, -3);
    }
    headers['Content-Type'] = TYPES[path.extname(name).toLowerCase()] || 'application/octet-stream';
    headers['Content-Length'] = fs.statSync(file).size;
    headers['Cache-Control'] = pathname.startsWith('/assets/')
      ? 'public, max-age=31536000, immutable'
      : 'no-cache';

    res.writeHead(status, headers);
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file)
      .on('error', () => res.destroy())
      .pipe(res);
  })
  .listen(PORT, () => console.log(`BentoPDF en ligne sur le port ${PORT}`));
