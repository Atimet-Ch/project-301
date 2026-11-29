import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';

const port = Number(process.env.PORT || 3001);
const origins = process.env.APP_ORIGIN
  ? [process.env.APP_ORIGIN]
  : [`http://127.0.0.1:${port}`, `http://localhost:${port}`, 'http://127.0.0.1:5173', 'http://localhost:5173'];
const serveDirectory = fileURLToPath(new URL('../dist', import.meta.url));
createApp({ origins, serveDirectory }).listen(port, '127.0.0.1', () => {
  console.log(`SKB CAVERNS server: http://127.0.0.1:${port}`);
});
