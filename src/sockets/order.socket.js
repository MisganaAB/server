const { getIO } = require("../config/socket");
const orderService = require("../services/order.service");
const tableRepository = require("../repositories/table.repository");

const KITCHEN_ROOM = "kitchen";
const ADMIN_ROOM = "admin";

/**
 * Registers all order-related socket events
 * Handles table-specific connections and order workflow
 */
function registerOrderSocket(io) {
  io.on("connection", (socket) => {
    console.log(`[Socket] Connected: ${socket.id}`);

    // ==========================================
    // TABLE JOIN EVENT - Isolate to specific table
    // ==========================================
    socket.on("join-table", async (tableNumber, callback) => {
      try {
        const normalizedTableNumber = Number(tableNumber);
        if (!Number.isInteger(normalizedTableNumber) || normalizedTableNumber < 1) {
          return callback?.({ success: false, error: "Table number required" });
        }

        const table = await tableRepository.findByNumber(normalizedTableNumber);
        if (!table) {
          return callback?.({ success: false, error: "Table not found" });
        }

        const room = `table-${normalizedTableNumber}`;
        socket.join(room);
        socket.tableNumber = normalizedTableNumber;

        console.log(
          `[Table ${normalizedTableNumber}] Customer joined - Socket: ${socket.id}`,
        );

        // Notify this table that connection is established
        socket.emit("table-connected", {
          tableNumber: normalizedTableNumber,
          message: `Connected to table ${normalizedTableNumber}`,
          timestamp: new Date(),
        });

        // Callback to confirm join
        callback?.({ success: true, room, tableNumber: normalizedTableNumber });
      } catch (error) {
        console.error("Join table error:", error);
        callback?.({ success: false, error: error.message });
      }
    });

    // ==========================================
    // KITCHEN/ADMIN JOIN EVENT
    // ==========================================
    socket.on("join-kitchen", (callback) => {
      try {
        socket.join(KITCHEN_ROOM);
        socket.join(ADMIN_ROOM);
        socket.isKitchen = true;

        console.log(`[Kitchen] Staff joined - Socket: ${socket.id}`);

        socket.emit("kitchen-connected", {
          message: "Connected to kitchen",
          timestamp: new Date(),
        });

        callback?.({ success: true, room: KITCHEN_ROOM });
      } catch (error) {
        console.error("Join kitchen error:", error);
        callback?.({ success: false, error: error.message });
      }
    });

    // ==========================================
    // CREATE ORDER EVENT (Customer confirms order)
    // ==========================================
    socket.on("create-order", async (orderData, callback) => {
      try {
        const { tableNumber, items } = orderData;

        if (!tableNumber || !items || items.length === 0) {
          return callback?.({
            success: false,
            error: "Invalid order data",
          });
        }

        console.log(
          `[Order] New order from table ${tableNumber}: ${items.length} items`,
        );

        // Create order via service
        const order = await orderService.create({
          table_number: Number(tableNumber),
          items: items.map((item) => ({
            menu_item_id: item.menuItemId,
            quantity: item.quantity,
          })),
          customer_note: orderData.customerNote || null,
        });

        // Notify the specific table - order confirmed
        io.to(`table-${tableNumber}`).emit("order-confirmed", {
          orderId: order.id,
          tableNumber,
          status: "PENDING",
          message: "Your order has been sent to the kitchen",
          timestamp: new Date(),
        });

        // Notify kitchen - new order received
        io.to(KITCHEN_ROOM).emit("new-order", {
          id: order.id,
          tableNumber,
          status: order.status,
          items: order.order_items,
          createdAt: order.created_at,
          customerNote: order.customer_note,
        });

        console.log(`[Order #${order.id}] Created - Status: PENDING`);

        // Acknowledge to client
        callback?.({
          success: true,
          order: { id: order.id, status: order.status },
        });
      } catch (error) {
        console.error("Create order error:", error);
        callback?.({
          success: false,
          error: error.message || "Failed to create order",
        });
      }
    });

    // ==========================================
    // SEND TO KITCHEN EVENT (Waiter sends order to kitchen)
    // This is for waiter app only - marks order as ready for kitchen
    // ==========================================
    socket.on("send-to-kitchen", async (orderData, callback) => {
      try {
        const { orderId, tableNumber } = orderData;

        if (!orderId) {
          return callback?.({
            success: false,
            error: "Order ID required",
          });
        }

        // Update order status to CONFIRMED (waiter sent it)
        const updated = await orderService.updateStatus(orderId, "preparing");

        console.log(
          `[Order #${orderId}] Sent to kitchen by waiter - Status: PREPARING`,
        );

        // Notify table - order is being prepared
        io.to(`table-${tableNumber}`).emit("order-status-updated", {
          orderId,
          status: "PREPARING",
          message: "Your order is being prepared",
          timestamp: new Date(),
        });

        // Update kitchen board
        io.to(KITCHEN_ROOM).emit("order-status-updated", {
          orderId,
          status: "PREPARING",
          message: `Order #${orderId} now being prepared`,
        });

        callback?.({ success: true, orderId, status: "PREPARING" });
      } catch (error) {
        console.error("Send to kitchen error:", error);
        callback?.({
          success: false,
          error: error.message || "Failed to send order",
        });
      }
    });

    // ==========================================
    // READY FOR PICKUP EVENT (Kitchen marks order ready)
    // ==========================================
    socket.on("mark-ready", async (orderData, callback) => {
      try {
        const { orderId, tableNumber } = orderData;

        if (!orderId) {
          return callback?.({
            success: false,
            error: "Order ID required",
          });
        }

        // Update order status to READY
        const updated = await orderService.updateStatus(orderId, "ready");

        console.log(`[Order #${orderId}] Marked as READY by kitchen`);

        // Notify the table - order is ready
        io.to(`table-${tableNumber}`).emit("order-ready", {
          orderId,
          status: "READY",
          message: "Your order is ready! Please pick it up.",
          timestamp: new Date(),
        });

        // Update kitchen board
        io.to(KITCHEN_ROOM).emit("order-status-updated", {
          orderId,
          status: "READY",
          message: `Order #${orderId} ready for pickup!`,
        });

        // Notify cashier - ready for payment
        io.to(ADMIN_ROOM).emit("order-ready-for-payment", {
          orderId,
          tableNumber,
          status: "READY",
        });

        callback?.({ success: true, orderId, status: "READY" });
      } catch (error) {
        console.error("Mark ready error:", error);
        callback?.({
          success: false,
          error: error.message || "Failed to mark order as ready",
        });
      }
    });

    // ==========================================
    // ORDER STATUS UPDATE EVENT (Generic)
    // ==========================================
    socket.on("update-order-status", async (orderData, callback) => {
      try {
        const { orderId, status, tableNumber } = orderData;

        if (!orderId || !status) {
          return callback?.({
            success: false,
            error: "Order ID and status required",
          });
        }

        // Update via service
        const updated = await orderService.updateStatus(orderId, status);

        console.log(`[Order #${orderId}] Status updated to: ${status}`);

        // Notify table
        io.to(`table-${tableNumber}`).emit("order-status-updated", {
          orderId,
          status,
          timestamp: new Date(),
        });

        // Notify kitchen
        io.to(KITCHEN_ROOM).emit("order-status-updated", {
          orderId,
          status,
        });

        callback?.({ success: true, orderId, status });
      } catch (error) {
        console.error("Update status error:", error);
        callback?.({
          success: false,
          error: error.message || "Failed to update status",
        });
      }
    });

    // ==========================================
    // CANCEL ORDER EVENT (Customer cancels before kitchen)
    // ==========================================
    socket.on("cancel-order", async ({ orderId }, callback) => {
      try {
        const updated = await orderService.cancelOrder(orderId);
        callback?.({ success: true, order: updated });
      } catch (err) {
        console.error("Cancel order socket error:", err);
        callback?.({ success: false, error: err.message });
      }
    });

    // ==========================================
    // PAYMENT RECEIVED EVENT (Cashier confirms payment)
    // ==========================================
    socket.on("payment-received", async (paymentData, callback) => {
      try {
        const { orderId, tableNumber, amount } = paymentData;

        if (!orderId || !amount) {
          return callback?.({
            success: false,
            error: "Order ID and amount required",
          });
        }

        // Mark order as completed
        const updated = await orderService.updateStatus(orderId, "completed");

        console.log(`[Order #${orderId}] Payment received - Amount: ${amount}`);

        // Notify table - order completed
        io.to(`table-${tableNumber}`).emit("payment-confirmed", {
          orderId,
          amount,
          status: "COMPLETED",
          message: "Payment received. Thank you!",
          timestamp: new Date(),
        });

        // Update kitchen/cashier board
        io.to(KITCHEN_ROOM).emit("order-completed", {
          orderId,
          status: "COMPLETED",
        });

        io.to(ADMIN_ROOM).emit("payment-recorded", {
          orderId,
          tableNumber,
          amount,
          status: "COMPLETED",
        });

        callback?.({ success: true, orderId, status: "COMPLETED" });
      } catch (error) {
        console.error("Payment error:", error);
        callback?.({
          success: false,
          error: error.message || "Failed to process payment",
        });
      }
    });

    // ==========================================
    // DISCONNECTION HANDLER
    // ==========================================
    socket.on("disconnect", () => {
      const tableNum = socket.tableNumber;
      const isKitchenStaff = socket.isKitchen;

      if (tableNum) {
        console.log(
          `[Table ${tableNum}] Customer disconnected - Socket: ${socket.id}`,
        );
      } else if (isKitchenStaff) {
        console.log(`[Kitchen] Staff disconnected - Socket: ${socket.id}`);
      } else {
        console.log(`[Socket] Disconnected: ${socket.id}`);
      }
    });

    // ==========================================
    // ERROR HANDLING
    // ==========================================
    socket.on("error", (error) => {
      console.error(`[Socket Error] ${socket.id}:`, error);
    });
  });
}

/**
 * Emit new order to kitchen
 */
function emitNewOrder(order) {
  try {
    const io = getIO();
    io.to(KITCHEN_ROOM).emit("new-order", order);
  } catch (err) {
    console.warn("[Socket.IO] Could not emit new-order:", err.message);
  }
}

/**
 * Emit order status update to specific table, kitchen, and cashier/admin
 */
function emitOrderStatusUpdate({ orderId, tableNumber, status }) {
  try {
    const io = getIO();
    io.to(`table-${tableNumber}`).emit("order-status-updated", {
      orderId,
      tableNumber,
      status,
      timestamp: new Date(),
    });
    io.to(KITCHEN_ROOM).emit("order-status-updated", { orderId, tableNumber, status });
    io.to(ADMIN_ROOM).emit("order-status-updated", { orderId, tableNumber, status });
  } catch (err) {
    console.warn("[Socket.IO] Could not emit order-status-updated:", err.message);
  }
}

/**
 * Emit order updated (e.g. additional items added before kitchen starts)
 */
function emitOrderUpdated(order) {
  try {
    const io = getIO();
    const tableNumber =
      order.tableNumber ??
      order.restaurant_tables?.table_number ??
      order.table_number;

    if (tableNumber) {
      io.to(`table-${tableNumber}`).emit("order-updated", order);
    }
    io.to(KITCHEN_ROOM).emit("order-updated", order);
    io.to(ADMIN_ROOM).emit("order-updated", order);
  } catch (err) {
    console.warn("[Socket.IO] Could not emit order-updated:", err.message);
  }
}

/**
 * Emit payment confirmation
 */
function emitPaymentReceived({ orderId, tableNumber, amount }) {
  try {
    const io = getIO();
    io.to(`table-${tableNumber}`).emit("payment-received", { orderId, tableNumber, amount });
    io.to(KITCHEN_ROOM).emit("order-completed", { orderId, tableNumber, status: "COMPLETED" });
    io.to(ADMIN_ROOM).emit("payment-recorded", { orderId, tableNumber, amount });
    io.to(ADMIN_ROOM).emit("order-completed", { orderId, tableNumber, status: "COMPLETED" });
  } catch (err) {
    console.warn("[Socket.IO] Could not emit payment-received:", err.message);
  }
}

module.exports = {
  registerOrderSocket,
  emitNewOrder,
  emitOrderUpdated,
  emitOrderStatusUpdate,
  emitPaymentReceived,
};
