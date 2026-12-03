/// <reference types="vitest/config" />
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

/** Em desenvolvimento a API roda dentro do Vite (carregada por ssrLoadModule, com HMR). */
function localApi(): Plugin {
  const dataDir = process.env.AEL_DATA_DIR ?? fileURLToPath(new URL('./data', import.meta.url));
  return {
    name: 'ael-local-api',
    configureServer(server) {
      let cached:
        | { mod: unknown; handler: (req: IncomingMessage, res: ServerResponse) => Promise<void> }
        | undefined;
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api/')) return next();
        const mod = (await server.ssrLoadModule('/server/api.ts')) as {
          createApi: (o: {
            dataDir: string;
          }) => (req: IncomingMessage, res: ServerResponse) => Promise<void>;
        };
        if (cached?.mod !== mod) cached = { mod, handler: mod.createApi({ dataDir }) };
        await cached.handler(req, res);
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localApi()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: { environment: 'node', include: ['src/**/*.test.{ts,tsx}', 'server/**/*.test.ts'] },
});
