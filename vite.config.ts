import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import mkcert from 'vite-plugin-mkcert';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), mkcert()],
  server: {
    // https: true,   // dev over HTTPS
    host: true,
    port: 5173,
    open: true,
    cors: true,
    proxy: {
      // Proxy to your n8n host; strip the /api/n8n prefix.
      '/api/n8n': {
        target: 'https://d-target-sb.d-rive.click',
        changeOrigin: true,
        secure: true, // set to false ONLY if target has self-signed cert
        rewrite: (path) => path.replace(/^\/api\/n8n/, ''),
      },
      // (optional) if you have your own text chat API
      // '/api/chat': { target: 'https://your-text-api', changeOrigin: true, secure: true },
    },
  },
});
