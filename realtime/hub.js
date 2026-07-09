const { WebSocketServer } = require('ws');

const clients = new Set();
let wss = null;

function init(httpServer) {
  wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws) => {
    clients.add(ws);
    ws.on('close', () => clients.delete(ws));
    ws.on('error', () => clients.delete(ws));
    send(ws, 'connected', { live: true });
  });

  console.log('WebSocket realtime hub ready at /ws');
}

function send(ws, type, payload) {
  if (ws.readyState !== ws.OPEN) return;
  ws.send(JSON.stringify({ type, payload, ts: Date.now() }));
}

function broadcast(type, payload) {
  const message = JSON.stringify({ type, payload, ts: Date.now() });
  for (const ws of clients) {
    if (ws.readyState === ws.OPEN) ws.send(message);
  }
}

module.exports = { init, broadcast };
