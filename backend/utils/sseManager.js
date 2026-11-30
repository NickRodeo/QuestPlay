let clients = [];

const addClient = (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  const clientId = Date.now();
  clients.push({ id: clientId, res });

  // Kirim ping awal agar koneksi tetap aktif
  res.write(
    `data: ${JSON.stringify({ type: "CONNECTED", serverNow: new Date() })}\n\n`
  );

  req.on("close", () => {
    clients = clients.filter((c) => c.id !== clientId);
  });
};

const broadcastBoardUpdate = (eventType, payload = {}) => {
  const message = JSON.stringify({
    type: eventType,
    serverNow: new Date(),
    ...payload,
  });

  clients.forEach((client) => {
    client.res.write(`data: ${message}\n\n`);
  });
};

module.exports = { addClient, broadcastBoardUpdate };
