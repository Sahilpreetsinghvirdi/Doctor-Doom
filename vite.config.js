import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  optimizeDeps: {
    include: [
      'three',
      'three/addons/loaders/GLTFLoader.js',
      'three/addons/libs/meshopt_decoder.module.js',
      'three/addons/exporters/GLTFExporter.js',
    ],
  },
  build: { chunkSizeWarningLimit: 800 },
})
