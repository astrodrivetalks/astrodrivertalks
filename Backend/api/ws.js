// Vercel entry point for the live-session WebSocket (/ws). Separate from index.js, so the REST API is not affected by it.
// Connections close when the function reaches maxDuration (vercel.json); the website then reconnects by itself.
import { createServer } from 'node:http';

let startup; // one MongoDB connection, reused while the instance is warm

async function start() {
  const [{ connectDatabase }, { handleUpgrade }] = await Promise.all([import('../dist/config/database.js'), import('../dist/modules/consultations/session.socket.js')]);
  await connectDatabase();
  return handleUpgrade;
}

const server = createServer((_req, res) => { res.statusCode = 426; res.setHeader('upgrade', 'websocket'); res.end('Use a WebSocket connection'); });

server.on('upgrade', async (req, socket, head) => {
  socket.on('error', () => socket.destroy());
  try {
    startup ??= start();
    (await startup)(req, socket, head);
  } catch (err) {
    startup = undefined; // retry on the next connection
    console.error('Socket startup failed:', err?.message);
    socket.end('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
  }
});

export default server;
