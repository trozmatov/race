import { defineConfig } from 'vite';

// Frontend client/ papkasida, tayyor fayllar dist/ ga yig'iladi (uni server tarqatadi).
export default defineConfig({
  root: 'client',
  build: { outDir: '../dist', emptyOutDir: true },
  server: {
    host: true,
    fs: { allow: ['..'] },
    proxy: { '/socket.io': { target: `http://localhost:${process.env.PORT || 3000}`, ws: true } },
  },
});
