export function createRealtimeHub() {
  const clients = new Set();

  return {
    subscribe(req, res) {
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);
      clients.add(res);

      const keepAlive = setInterval(() => {
        res.write(': keepalive\n\n');
      }, 25000);

      req.on('close', () => {
        clearInterval(keepAlive);
        clients.delete(res);
      });
    },

    broadcast(event, payload = {}) {
      const data = JSON.stringify({ ...payload, timestamp: new Date().toISOString() });
      for (const client of clients) {
        client.write(`event: ${event}\ndata: ${data}\n\n`);
      }
    },

    getClientCount() {
      return clients.size;
    },
  };
}
