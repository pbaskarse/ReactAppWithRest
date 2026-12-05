import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: '/ReactAppWithRest/',
  server: {
    proxy: {
      '/api': {
        target: 'https://crud-rest-api-ou0z.onrender.com',
        changeOrigin: true,
        secure: false,
      },
    },
  },
});
