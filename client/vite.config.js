import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  // In development, /api requests are forwarded to the Express server.
  server: { port: 5173, proxy: { '/api': 'http://localhost:5000' } },
});
