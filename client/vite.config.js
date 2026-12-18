import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // The API's CORS setting (CLIENT_URL) expects the app on this port.
    port: 5173,
    strictPort: true,
  },
});
