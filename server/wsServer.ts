import http from 'node:http';
import dotenv from 'dotenv';
import express from 'express';
import { MultiplayerServer } from './MultiplayerServer.ts';

dotenv.config();

const WS_PORT = Number(process.env.WS_PORT || (process.env.RENDER ? process.env.PORT : undefined)) || 3001;
const ALLOWED_ORIGINS = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

function applyCors(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
): void {
  const origin = req.headers.origin;
  if (origin) {
    const isLocalOrigin = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
    if (isLocalOrigin || ALLOWED_ORIGINS.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
    }
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
}

function bootstrapWsServer(): void {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));
  app.use(applyCors);

  const httpServer = http.createServer(app);
  const mpServer = new MultiplayerServer(httpServer);

  mpServer.attachRestRoutes(app);

  app.get('/api/health', (_req, res) => {
    res.json({
      ...mpServer.getStats(),
      service: 'elemental-arena-ws-standalone',
      wsPort: WS_PORT,
    });
  });

  app.get('/', (_req, res) => {
    res.json({
      service: 'Elemental Arena Multiplayer WebSocket Server',
      wsEndpoint: `ws://localhost:${WS_PORT}/ws`,
      healthEndpoint: `http://localhost:${WS_PORT}/api/health`,
      ...mpServer.getStats(),
    });
  });

  httpServer.listen(WS_PORT, '0.0.0.0', () => {
    console.log(
      `Elemental Arena standalone WebSocket server listening on ws://0.0.0.0:${WS_PORT}/ws`,
    );
  });

  const shutdown = () => {
    mpServer.dispose();
    httpServer.close(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrapWsServer();
