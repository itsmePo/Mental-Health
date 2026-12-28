import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

export default defineConfig({
  base: './',
  plugins: [react(), {
    name: 'offline-static-assets',
    apply: 'build',
    transformIndexHtml(html) { return html.replace('<head>', '<head>'+ '<meta http-equiv="Content-Security-Policy" content="default-src \'self\'; script-src \'self\'; style-src \'self\' \'unsafe-inline\'; img-src \'self\' data: blob:; font-src \'self\'; connect-src \'self\'; worker-src \'self\'; object-src \'none\'; base-uri \'self\'; form-action \'self\'">'); },
    closeBundle() {
      const root = 'dist';
      function walk(dir: string): string[] {
        return readdirSync(dir, { withFileTypes: true }).flatMap(item =>
          item.isDirectory() ? walk(join(dir, item.name)) : [join(dir, item.name)]);
      }
      const files = walk(root).filter(p => !p.endsWith('/sw.js')).sort();
      const version = createHash('sha256');
      files.forEach(p => version.update(readFileSync(p)));
      const cache = 'safemind-v2-' + version.digest('hex').slice(0, 16);
      const urls = files.map(p => './' + p.slice(root.length + 1));
      writeFileSync(join(root, 'sw.js'), `
const PREFIX = 'safemind-v2:' + self.registration.scope + ':';
const CACHE = PREFIX + ${JSON.stringify(cache)};
const ASSETS = ${JSON.stringify(urls)};
self.addEventListener('install', event => event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS))));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key))))));
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;
  event.respondWith(caches.open(CACHE).then(async cache => {
    if (event.request.mode === 'navigate') return (await cache.match('./index.html')) || fetch(event.request);
    return (await cache.match(event.request, {ignoreVary: true})) || fetch(event.request);
  }));
});`);
    }
  }]
});
