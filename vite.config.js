import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    target: 'esnext',
    cssCodeSplit: true,
    chunkSizeWarningLimit: 900,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor-framework',
              test: /[\\/]node_modules[\\/](react|react-dom|scheduler|zustand)[\\/]/,
              priority: 40,
            },
            {
              name: 'vendor-three-core',
              test: /[\\/]node_modules[\\/](three|@react-three[\\/]fiber|its-fine|react-reconciler)[\\/]/,
              priority: 30,
            },
            {
              name: 'vendor-drei',
              test: /[\\/]node_modules[\\/](@react-three[\\/]drei|troika-|webgl-sdf-generator|bidi-js|maath)[\\/]/,
              priority: 20,
            },
            {
              name: 'vendor-postprocessing',
              test: /[\\/]node_modules[\\/](@react-three[\\/]postprocessing|postprocessing|n8ao)[\\/]/,
              priority: 10,
            },
          ],
        },
      },
    },
  },
});
