const { getIO } = require("../config/socket");

const KITCHEN_ROOM = "kitchen";

/**
 * Registers connection-level event handlers. Called once from server.js
 * right after Socket.IO is initialized.
 *
 * Flow:
 *  - Customers join a room named `table-<tableNumber>` so they only get
 *    updates about their own order.
 *  - Kitchen/staff screens join the shared "kitchen" room so they see
 *    every new order as it comes in.
 */
function registerOrderSocket(io) {
  io.on("connection", (socket) => {
    console.log(`Socket connected: ${socket.id}`);

    socket.on("join-table", (tableNumber) => {
      const room = `table-${tableNumber}`;
      socket.join(room);
      socket.emit("joined-room", room);
    });

    socket.on("join-kitchen", () => {
      socket.join(KITCHEN_ROOM);
      socket.emit("joined-room", KITCHEN_ROOM);
    });

    socket.on("disconnect", () => {
      console.log(`Socket disconnected: ${socket.id}`);
    });
  });
}

/** Notifies the kitchen screen(s) that a new order has been placed. */
function emitNewOrder(order) {
  const io = getIO();
  io.to(KITCHEN_ROOM).emit("new-order", order);
}

/** Notifies a specific table (and the kitchen, for board sync) of a status change. */
function emitOrderStatusUpdate({ orderId, tableNumber, status }) {
  const io = getIO();
  io.to(`table-${tableNumber}`).emit("order-status-updated", { orderId, status });
  io.to(KITCHEN_ROOM).emit("order-status-updated", { orderId, status });
}

/** Notifies a table that their payment was successfully recorded. */
function emitPaymentReceived({ orderId, tableNumber }) {
  const io = getIO();
  io.to(`table-${tableNumber}`).emit("payment-received", { orderId });
}

module.exports = {
  registerOrderSocket,
  emitNewOrder,
  emitOrderStatusUpdate,
  emitPaymentReceived,
};