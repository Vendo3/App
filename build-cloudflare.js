const { copyFileSync, mkdirSync } = require('node:fs');
const { join } = require('node:path');

const output = join(__dirname, '.cloudflare-assets');
mkdirSync(output, { recursive: true });
for (const name of ['index.html', 'assiduidade.js', 'assiduidade.css', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png']) {
  copyFileSync(join(__dirname, name), join(output, name));
}
