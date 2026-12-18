import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import { MultiplayerServer } from './server/MultiplayerServer.ts';

dotenv.config();

if (
  process.env.VITE_WS_URL &&
  (/^(ws|wss):\/\/https?:\/\//i.test(process.env.VITE_WS_URL) ||
    /localhost|127\.0\.0\.1|0\.0\.0\.0|elemental-arena\.ai\.studio/i.test(process.env.VITE_WS_URL))
) {
  delete process.env.VITE_WS_URL;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

async function bootstrap() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json());

  const httpServer = http.createServer(app);
  const mpServer = new MultiplayerServer(httpServer);

  mpServer.attachRestRoutes(app);

  app.get('/api/health', (_req, res) => {
    res.json(mpServer.getStats());
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        watch: process.env.DISABLE_HMR === 'true' ? null : undefined,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Elemental Arena server listening on 0.0.0.0:${PORT} (${IS_PROD ? 'production' : 'development'})`);
  });

  const shutdown = () => {
    mpServer.dispose();
    httpServer.close(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('Failed to start Elemental Arena server:', err);
  process.exit(1);
});
