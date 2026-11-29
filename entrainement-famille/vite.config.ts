import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
import { HttpsProxyAgent } from 'https-proxy-agent';

// La clé Gemini reste côté serveur : le navigateur appelle /api/gemini/...
// et Vite ajoute l'en-tête x-goog-api-key avant de relayer à Google.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const outbound = process.env.HTTPS_PROXY || process.env.https_proxy;
  const geminiProxy = {
    '/api/gemini': {
      target: 'https://generativelanguage.googleapis.com',
      changeOrigin: true,
      rewrite: (p: string) => p.replace(/^\/api\/gemini/, '/v1beta'),
      headers: env.GEMINI_API_KEY ? { 'x-goog-api-key': env.GEMINI_API_KEY } : {},
      // Respecte un proxy HTTPS d'entreprise s'il est défini.
      ...(outbound ? { agent: new HttpsProxyAgent(outbound) } : {}),
    },
  };
  return {
    plugins: [react(), tailwindcss()],
    resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
    server: { port: Number(env.PORT) || 5173, host: '0.0.0.0', proxy: geminiProxy },
    preview: { port: Number(env.PORT) || 4173, host: '0.0.0.0', proxy: geminiProxy },
  };
});
