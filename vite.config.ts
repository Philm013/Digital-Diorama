import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { workbenchPlugin } from './src/workbench/devServer';

// The World Engine is built from its source, this app's copy in world-engine/. Its asset modules (assets/models) are
// imported lazily, one chunk per module. Every module imports `three`, so it is de-duplicated to the single copy
// installed here.
export default defineConfig({
  base: './',
  // workbenchPlugin: dev-only file access for the animal workbench (workbench.html)
  plugins: [react(), tailwindcss(), workbenchPlugin()],
  resolve: { dedupe: ['three'], alias: { 'world-engine': fileURLToPath(new URL('./world-engine/src', import.meta.url)) } },
  // Only scan the app's own pages (the app and its dev tools).
  optimizeDeps: { entries: ['index.html', 'workbench.html', 'review.html'], include: ['three', 'blockly'] },
  server: { host: true },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 3000,
    // pictures stay files of their own: hundreds of small ones would swell the script that everyone downloads
    assetsInlineLimit: (file) => (file.endsWith('.webp') ? false : undefined),
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three/')) return 'three';
          if (id.includes('node_modules/blockly/')) return 'blockly';
          if (id.includes('node_modules/react')) return 'react';
          return undefined;
        },
      },
    },
  },
});
