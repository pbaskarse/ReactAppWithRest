import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        //target: 'http://127.0.0.1:5227', // Replace with your ASP.NET Core port
        target: 'https://crud-rest-api-ou0z.onrender.com',
        plugins: [react()],
        base: '/ReactAppWithRest/',
        changeOrigin: true,
        secure: false, // Allows self-signed HTTPS certificates if using https://localhost:7xxx
      },
    },
  },
});