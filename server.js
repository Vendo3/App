const http = require('node:http');
const { readFile } = require('node:fs/promises');
const { join } = require('node:path');
const health = require('./api/health');
const assiduidade = require('./api/assiduidade');

const assets = new Map([
  ['/', ['index.html', 'text/html']],
  ['/resumo-excel.js', ['resumo-excel.js', 'text/javascript']],
  ['/fflate.js', ['node_modules/fflate/umd/index.js', 'text/javascript']],
  ['/assiduidade.css', ['assiduidade.css', 'text/css']],
  ['/assiduidade.js', ['assiduidade.js', 'text/javascript']],
  ['/manifest.webmanifest', ['manifest.webmanifest', 'application/manifest+json']],
  ['/icon-180.png', ['icon-180.png', 'image/png']],
  ['/icon-192.png', ['icon-192.png', 'image/png']],
  ['/icon-512.png', ['icon-512.png', 'image/png']]
]);

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (assets.has(url.pathname)) {
    const [file, type] = assets.get(url.pathname);
    res.setHeader('Content-Type', type.startsWith('text/') ? type + '; charset=utf-8' : type);
    res.end(await readFile(join(__dirname, file)));
    return;
  }
  res.status = code => {
    res.statusCode = code;
    return res;
  };
  res.json = body => {
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(body));
  };
  req.query = Object.fromEntries(url.searchParams);
  if (url.pathname === '/api/health') return health(req, res);
  if (url.pathname !== '/api/assiduidade') return res.status(404).json({ erro: 'Página inexistente.' });

  if (req.method === 'POST') {
    let body = '';
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 16384) return res.status(413).json({ erro: 'Pedido demasiado grande.' });
    }
    try {
      req.body = JSON.parse(body);
    } catch {
      return res.status(400).json({ erro: 'JSON inválido.' });
    }
  }
  await assiduidade(req, res);
});

module.exports = server;
if (require.main === module) {
  if (!process.env.APP_PASSWORD) throw new Error('Configura APP_PASSWORD antes de arrancar.');
  server.listen(3000, '127.0.0.1', () => console.log('Assiduidade: http://localhost:3000'));
}
