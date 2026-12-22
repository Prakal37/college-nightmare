import { defineConfig } from 'vite';
import { resolve } from 'node:path';

/**
 * The game's HTML entry lives in game.html. In dev, requests for "/" (and
 * "/index.html") are rewritten to it; the production build emits dist/index.html.
 */
function gameEntryPlugin() {
  return {
    name: 'college-nightmare-game-entry',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const url = req.url || '/';
        if (url === '/') req.url = '/game.html';
        else if (url.startsWith('/?')) req.url = `/game.html${url.slice(1)}`;
        else if (url === '/index.html' || url.startsWith('/index.html?')) req.url = `/game.html${url.slice('/index.html'.length)}`;
        next();
      });
    },
  };
}

/** Ship the built page as dist/index.html so any static host works. */
function emitAsIndexHtml() {
  return {
    name: 'college-nightmare-index-html',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const asset = bundle['game.html'];
      if (!asset) return;
      delete bundle['game.html'];
      asset.fileName = 'index.html';
      bundle['index.html'] = asset;
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [gameEntryPlugin(), emitAsIndexHtml()],
  server: { host: '127.0.0.1', port: 5188 },
  preview: { host: '127.0.0.1', port: 4173 },
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      input: { index: resolve(process.cwd(), 'game.html') },
    },
  },
});
