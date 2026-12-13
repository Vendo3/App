const { copyFileSync, mkdirSync } = require('node:fs');
const { join } = require('node:path');

const output = join(__dirname, '.cloudflare-assets');
mkdirSync(output, { recursive: true });
for (const name of ['index.html', 'assiduidade.js', 'assiduidade.css', 'resumo-excel.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png']) {
  copyFileSync(join(__dirname, name), join(output, name));
}

copyFileSync(join(__dirname, 'node_modules', 'fflate', 'umd', 'index.js'), join(output, 'fflate.js'));
