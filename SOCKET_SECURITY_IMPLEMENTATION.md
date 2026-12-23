# Server-Side Socket.IO Security Implementation

## 🔐 Quick Setup Guide

### 1. Enable Authentication

```javascript
// server.js
const io = require("socket.io")(server, {
  cookie: true,
  cors: {
    origin: process.env.CLIENT_URL,
    credentials: true,
    methods: ["GET", "POST"],
  },
  transports: ["websocket"],
  maxHttpBufferSize: 1e6, // 1 MB max payload
  pingInterval: 25000,
  pingTimeout: 5000,
});

// Middleware to verify JWT
io.use((socket, next) => {
  try {
    const token =
      socket.handshake.auth.token ||
      socket.handshake.headers.cookie?.split("access_token=")[1];

    if (!token) {
      return next(new Error("Missing authentication token"));
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    socket.user = decoded;
    socket.userId = decoded.id;

    next();
  } catch (err) {
    next(new Error("Invalid token"));
  }
});
```

### 2. Implement Authorization Middleware

```javascript
// middleware/socketAuth.js
function requireRole(...roles) {
  return (socket, next) => {
    if (!socket.user) {
      return next(new Error("Not authenticated"));
    }

    if (!roles.includes(socket.user.role)) {
      return next(new Error("Insufficient permissions"));
    }

    next();
  };
}

// Usage in handler:
socket.on("join-kitchen", requireRole("kitchen", "admin"), (callback) => {
  socket.join("kitchen");
  if (typeof callback === "function") {
    callback(true);
  }
});
```

### 3. Rate Limiting per Socket

```javascript
// config/rateLimit.js
class RateLimiter {
  constructor(maxEvents = 10, windowMs = 60000) {
    this.maxEvents = maxEvents;
    this.windowMs = windowMs;
    this.events = [];
  }

  isAllowed() {
    const now = Date.now();
    this.events = this.events.filter((time) => now - time < this.windowMs);

    if (this.events.length >= this.maxEvents) {
      return false;
    }

    this.events.push(now);
    return true;
  }
}

// Usage:
const limiters = new Map();

io.on("connection", (socket) => {
  limiters.set(socket.id, new RateLimiter());

  socket.on("update-order-status", (data) => {
    const limiter = limiters.get(socket.id);

    if (!limiter.isAllowed()) {
      socket.emit("error", { message: "Rate limit exceeded" });
      return;
    }

    handleStatusUpdate(data);
  });

  socket.on("disconnect", () => {
    limiters.delete(socket.id);
  });
});
```

### 4. Validate All Room Joins

```javascript
socket.on("join-table", async (tableNumber) => {
  try {
    // Verify table exists and is valid
    const table = await Table.findById(tableNumber);
    if (!table) {
      socket.emit("error", { message: "Invalid table" });
      return;
    }

    // For customers: verify they're seated at this table
    if (socket.user.role === "customer") {
      const seating = await Seating.findOne({
        userId: socket.userId,
        tableNumber,
        checkedOut: null,
      });

      if (!seating) {
        socket.disconnect(true);
        return;
      }
    }

    // Leave any existing table rooms
    socket.rooms.forEach((room) => {
      if (room.startsWith("table-")) {
        socket.leave(room);
      }
    });

    socket.join(`table-${tableNumber}`);

    // Log the action
    await AuditLog.create({
      userId: socket.userId,
      action: "JOIN_TABLE_ROOM",
      tableNumber,
      timestamp: new Date(),
    });
  } catch (error) {
    logger.error("Join table error:", error);
    socket.emit("error", { message: "Server error" });
  }
});
```

### 5. Secure Event Handlers with Validation

```javascript
socket.on("create-order", async (orderData, callback) => {
  try {
    // Validate input
    const schema = Joi.object({
      tableNumber: Joi.number().required().min(1),
      items: Joi.array()
        .items(
          Joi.object({
            menuItemId: Joi.number().required(),
            quantity: Joi.number().required().min(1).max(100),
          }),
        )
        .required()
        .min(1),
    });

    const { error, value } = schema.validate(orderData);
    if (error) {
      return callback({
        success: false,
        error: error.details[0].message,
      });
    }

    // Verify authorization
    if (socket.user.role === "customer") {
      const seating = await Seating.findOne({
        userId: socket.userId,
        tableNumber: value.tableNumber,
      });

      if (!seating) {
        return callback({
          success: false,
          error: "Not authorized for this table",
        });
      }
    }

    // Validate items exist and get current prices
    const items = [];
    let totalPrice = 0;

    for (const item of value.items) {
      const menuItem = await MenuItem.findById(item.menuItemId);

      if (!menuItem || !menuItem.available) {
        return callback({
          success: false,
          error: `Item ${item.menuItemId} not available`,
        });
      }

      // Use server-side price, never trust client
      const price = menuItem.price * item.quantity;
      totalPrice += price;

      items.push({
        menuItemId: item.menuItemId,
        quantity: item.quantity,
        price: menuItem.price,
      });
    }

    // Create order
    const order = await Order.create({
      tableNumber: value.tableNumber,
      userId: socket.user.role === "customer" ? socket.userId : null,
      items,
      totalPrice,
      status: "PENDING",
    });

    // Emit to kitchen
    io.to("kitchen").emit("new-order", {
      id: order.id,
      tableNumber: order.tableNumber,
      items: order.items,
      status: order.status,
      createdAt: order.createdAt,
    });

    // Audit log
    await AuditLog.create({
      userId: socket.userId,
      action: "CREATE_ORDER",
      orderId: order.id,
      amount: totalPrice,
      timestamp: new Date(),
    });

    // Return success
    callback({
      success: true,
      order: order,
    });
  } catch (error) {
    logger.error("Create order error:", error);
    callback({
      success: false,
      error: "Server error",
    });
  }
});
```

### 6. Implement Idempotency for Critical Operations

```javascript
// Store for tracking idempotency (use Redis in production)
const processedOperations = new Map();

socket.on("process-payment", async (paymentData, callback) => {
  const { orderId, amount, idempotencyKey } = paymentData;

  // Check if already processed
  if (processedOperations.has(idempotencyKey)) {
    const result = processedOperations.get(idempotencyKey);
    return callback(result);
  }

  try {
    // Validate authorization
    const order = await Order.findById(orderId);
    if (!order) {
      return callback({ success: false, error: "Order not found" });
    }

    // Verify amount matches
    if (order.totalPrice !== amount) {
      return callback({ success: false, error: "Amount mismatch" });
    }

    // Process payment
    const payment = await Payment.create({
      orderId,
      amount,
      status: "COMPLETED",
    });

    const result = { success: true, payment };

    // Cache result
    processedOperations.set(idempotencyKey, result);
    setTimeout(() => {
      processedOperations.delete(idempotencyKey);
    }, 3600000); // 1 hour

    callback(result);
  } catch (error) {
    logger.error("Payment error:", error);
    callback({ success: false, error: "Server error" });
  }
});
```

### 7. Comprehensive Audit Logging

```javascript
// utils/socketLogger.js
async function logSocketEvent(socket, action, data, result) {
  try {
    await AuditLog.create({
      userId: socket.userId,
      userRole: socket.user?.role,
      action,
      data: {
        ...data,
        socketId: socket.id,
        ipAddress: socket.handshake.address,
      },
      result: result.success ? "SUCCESS" : "FAILED",
      errorMessage: result.error || null,
      timestamp: new Date(),
    });
  } catch (error) {
    logger.error("Audit log error:", error);
  }
}

// Usage:
socket.on("update-order-status", async (data, callback) => {
  try {
    // ... validation and processing ...
    await logSocketEvent(socket, "UPDATE_ORDER_STATUS", data, {
      success: true,
    });
    callback({ success: true });
  } catch (error) {
    await logSocketEvent(socket, "UPDATE_ORDER_STATUS", data, {
      success: false,
      error: error.message,
    });
    callback({ success: false });
  }
});
```

### 8. Monitor and Alert

```javascript
// Monitor suspicious activity
setInterval(async () => {
  // Check for rate limit violations
  const recentErrors = await AuditLog.find({
    result: "FAILED",
    timestamp: { $gte: new Date(Date.now() - 300000) },
  })
    .sort({ timestamp: -1 })
    .limit(100);

  // Group by user
  const errorsByUser = {};
  recentErrors.forEach((log) => {
    if (!errorsByUser[log.userId]) {
      errorsByUser[log.userId] = 0;
    }
    errorsByUser[log.userId]++;
  });

  // Alert if user has too many errors
  for (const [userId, count] of Object.entries(errorsByUser)) {
    if (count > 20) {
      logger.warn(
        `⚠️ High error rate for user ${userId}: ${count} errors in 5 minutes`,
      );
      // Send alert to admin
      io.to("admin").emit("security-alert", {
        type: "HIGH_ERROR_RATE",
        userId,
        count,
        timestamp: new Date(),
      });
    }
  }
}, 300000); // Every 5 minutes
```

### 9. Graceful Disconnection & Cleanup

```javascript
socket.on("disconnect", async (reason) => {
  try {
    // Log disconnection
    await AuditLog.create({
      userId: socket.userId,
      action: "SOCKET_DISCONNECT",
      data: { reason },
      timestamp: new Date(),
    });

    // Cleanup user data
    // Remove from active sessions, etc.

    if (reason === "io server disconnect") {
      // Server initiated disconnect - possibly due to auth failure
      logger.warn(`Forced disconnect for user ${socket.userId}: ${reason}`);
    }
  } catch (error) {
    logger.error("Disconnect error:", error);
  }
});
```

### 10. Environment Variables

```bash
# .env
SOCKET_URL=wss://your-domain.com
JWT_SECRET=your-secret-key
CORS_ORIGIN=https://your-frontend.com
NODE_ENV=production
RATE_LIMIT_EVENTS=10
RATE_LIMIT_WINDOW=60000
MAX_PAYLOAD_SIZE=1000000
LOG_LEVEL=info
ALERT_EMAIL=admin@example.com
```

---

## ⚡ Performance & Security Checklist

- [ ] JWT validation on connection
- [ ] Role-based access control
- [ ] Input validation with Joi/Zod
- [ ] Room authorization checks
- [ ] Rate limiting per socket
- [ ] Idempotency for critical operations
- [ ] Comprehensive audit logging
- [ ] Error handling (no stack traces to client)
- [ ] Graceful disconnection
- [ ] Environment variables for secrets
- [ ] CORS properly configured
- [ ] WSS/HTTPS enforced
- [ ] Max payload size configured
- [ ] Ping/pong for connection health
- [ ] Connection timeout handling
- [ ] Security monitoring & alerts

---

## 🚨 Red Flags to Avoid

✗ No JWT validation
✗ Trusting client-provided amounts/prices
✗ No room authorization
✗ Using HTTP instead of HTTPS
✗ Storing sensitive data in logs
✗ No rate limiting
✗ Sending stack traces to clients
✗ No audit trail
✗ Hardcoded secrets
✗ No input validation
✗ Unlimited payload size
✗ No timeout handling
