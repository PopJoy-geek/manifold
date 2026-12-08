import { defineConfig } from 'vite';

// Scientific labs load these chunks on demand and reuse them across routes.
export default defineConfig({
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'three', test: /node_modules[\\/]three[\\/]/ },
            { name: 'katex', test: /node_modules[\\/]katex[\\/].*\.m?js$/ },
          ],
        },
      },
    },
  },
});
