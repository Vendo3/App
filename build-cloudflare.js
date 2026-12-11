const { copyFileSync, mkdirSync } = require('node:fs');
const { join } = require('node:path');

const output = join(__dirname, '.cloudflare-assets');
mkdirSync(output, { recursive: true });
for (const name of ['index.html', 'assiduidade.js', 'assiduidade.css']) {
  copyFileSync(join(__dirname, name), join(output, name));
}
