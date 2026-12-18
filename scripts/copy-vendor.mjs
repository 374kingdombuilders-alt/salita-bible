// Copies the browser (IIFE) builds of Capacitor + plugins into www/vendor so the
// app runs without a bundler. Runs automatically after `npm install`.
import { appendFileSync, copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'www', 'vendor');
mkdirSync(out, { recursive: true });

const files = {
  'capacitor.js': '@capacitor/core/dist/capacitor.js',
  'synapse.js': '@capacitor/synapse/dist/synapse.js',
  'app.js': '@capacitor/app/dist/plugin.js',
  'share.js': '@capacitor/share/dist/plugin.js',
  'filesystem.js': '@capacitor/filesystem/dist/plugin.js'
};
for (const [name, src] of Object.entries(files)) {
  copyFileSync(join(root, 'node_modules', src), join(out, name));
  console.log('vendor:', name);
}
// The filesystem plugin's IIFE expects a global named `synapse`, but the UMD build registers `outsystemsSynapse`.
appendFileSync(join(out, 'synapse.js'), '\nvar synapse = window.outsystemsSynapse;\n');
