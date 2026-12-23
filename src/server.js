const dotenv = require("dotenv");
dotenv.config();

const http = require("http");
const app = require("./app");
const { initSocket } = require("./config/socket");
const { registerOrderSocket } = require("./sockets/order.socket");
const { registerMenuRealtime } = require("./sockets/menu.socket");

const port = process.env.PORT || 3000;

// Create HTTP server
const server = http.createServer(app);

// Initialize Socket.IO and attach to HTTP server
const io = initSocket(server);

// Register socket event handlers
registerOrderSocket(io);
registerMenuRealtime(io);

// Start server
server.listen(port, () => {
  console.log(`✓ Server listening on port: ${port}`);
  console.log(`✓ Socket.IO initialized and ready for connections`);
});
