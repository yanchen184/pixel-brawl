import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

const CG_MODE = 'crazygames';

/** CrazyGames build only: loads the SDK and the shared bridge before the game bundle. */
function crazyGames(): Plugin {
  return {
    name: 'crazygames',
    apply: (_config, env) => env.mode === CG_MODE,
    transformIndexHtml: (html) =>
      html
        .replace('<html lang="zh-Hant">', '<html lang="en">')
        .replace('<title>像素格鬥</title>', '<title>Pixel Brawl</title>')
        .replace(/<meta name="description"[^>]*>/, '<meta name="description" content="Original 2.5D pixel arcade brawler." />')
        .replace(
          '</head>',
          '  <script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>\n    <script src="./cg-bridge.js"></script>\n  </head>',
        ),
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'cg-bridge.js', source: readFileSync('crazygames/shared/cg-bridge.js', 'utf8') });
    },
  };
}

export default defineConfig({
  base: '/',
  plugins: [crazyGames()],
  build: { target: 'es2022', assetsInlineLimit: 0 },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
});
