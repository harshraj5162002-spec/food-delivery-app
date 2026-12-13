import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development, API and live updates go to the backend on port 5000
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:5000', '/socket.io': { target: 'http://localhost:5000', ws: true } } },
});
