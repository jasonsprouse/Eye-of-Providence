import {defineConfig} from 'vite';

export default defineConfig({
  // Relative base ensures assets resolve cleanly on both root domains and GitHub Pages subpaths
  base: './',
  optimizeDeps: {
    include: ['onnxruntime-web/wasm', 'phonemizer'],
  },
  worker: {
    format: 'es',
  },
});
