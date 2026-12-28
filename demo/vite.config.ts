import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));

/** Puts the code and styles inside the page, so that one file is the whole app and loads nothing. */
function oneFile(): Plugin {
  return {
    name: 'one-file',
    generateBundle: {
      // Vite finishes the page in this same step, so this has to come last.
      order: 'post',
      handler(_, bundle) {
        const page = bundle['index.html'];
        if (page?.type !== 'asset') return;
        const icon = readFileSync(`${root}public/icon.svg`, 'base64');
        let html = String(page.source).replace('/icon.svg', `data:image/svg+xml;base64,${icon}`).replace(/ *<link rel="apple-touch-icon"[^>]*>\r?\n/, '');
        for (const [name, item] of Object.entries(bundle)) {
          if (item === page) continue;
          if (item.type === 'chunk') {
            const code = item.code.replaceAll('</script', '<\\/script');
            html = html
              .replace(/<script type="module"[^>]*><\/script>/, '')
              .replace('</body>', () => `<script type="module">\n${code}\n</script>\n  </body>`);
          } else if (name.endsWith('.css')) {
            html = html.replace(/<link rel="stylesheet"[^>]*>/, () => `<style>\n${String(item.source)}\n</style>`);
          } else {
            this.error(`${name} is not inside the page`);
          }
          delete bundle[name];
        }
        page.source = html;
      },
    },
  };
}

/** `dist-demo/index.html`: the app with the development page, for trying it on a phone. */
export default defineConfig({
  root,
  mode: 'demo',
  publicDir: false,
  plugins: [react(), oneFile()],
  build: {
    outDir: 'dist-demo',
    emptyOutDir: true,
    assetsInlineLimit: 100_000_000,
    cssCodeSplit: false,
    modulePreload: false,
    chunkSizeWarningLimit: 10_000,
    rolldownOptions: { output: { codeSplitting: false } },
  },
});
