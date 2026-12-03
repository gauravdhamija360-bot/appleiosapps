import http from 'node:http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { Server } from 'socket.io';
import { config } from './config.js';
import { initDatabase } from './db.js';
import { createRouter } from './routes.js';
import { attachChat } from './chat.js';

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: config.corsOrigin } });

// Number of proxies in front of the API (nginx locally; Caddy + nginx in production).
app.set('trust proxy', Number(process.env.TRUST_PROXY || 1));
app.use(helmet());
app.use(cors({ origin: config.corsOrigin }));
app.use(express.json({ limit: '100kb' }));
app.use('/api', createRouter(io));
app.use('/api', attachChat(io));

// Express 5 forwards async errors here.
app.use((err, _req, res, _next) => {
  console.error('[api]', err);
  res.status(500).json({ error: 'Internal server error' });
});


await initDatabase();
server.listen(config.port, () => {
  console.log(`[api] listening on :${config.port} — AI assistant: ${config.aiEnabled ? `Claude (${config.aiModel})` : 'rule-based fallback'}`);
});
