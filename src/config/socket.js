const { Server } = require("socket.io");

let io;

/**
 * Attaches Socket.IO to the existing HTTP server created by Express.
 * Call this once from server.js after the HTTP server is created.
 */
function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL || "*",
      methods: ["GET", "POST"],
      credentials: true,
    },
  });

  return io;
}

/**
 * Returns the singleton io instance. Use this from controllers/services
 * whenever you need to emit an event outside of the sockets/ folder.
 */
function getIO() {
  if (!io) {
    throw new Error(
      "Socket.IO has not been initialized yet. Call initSocket(server) first.",
    );
  }
  return io;
}

module.exports = { initSocket, getIO };
