import { defineConfig } from 'vite';

// Both libraries are needed on first paint. Separate hashes let browsers
// reuse them across releases that only change the laboratory.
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
