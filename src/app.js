const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const cookieParser = require("cookie-parser");

const authRoutes = require("./routes/auth.routes");
const menuRoutes = require("./routes/menu.routes");
const orderRoutes = require("./routes/order.routes");
const paymentRoutes = require("./routes/payment.routes");
const employeeRoutes = require("./routes/employee.routes");
const tableRoutes = require("./routes/table.routes");
const categoryRoutes = require("./routes/category.routes");

const { errorHandler, notFound } = require("./middleware/errorHandler");

const app = express();

// --- Global middleware ---
app.use(helmet());
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests from localhost, local IP network, or no origin (mobile)
      callback(null, true);
    },
    credentials: true,
  }),
);
app.use(express.json());
app.use(cookieParser());
app.use(morgan(process.env.NODE_ENV === "production" ? "combined" : "dev"));

app.get("/health", (req, res) => res.json({ status: "ok" }));

// --- Routes ---
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/menu", menuRoutes);
app.use("/api/v1/orders", orderRoutes);
app.use("/api/v1/payments", paymentRoutes);
app.use("/api/v1/employees", employeeRoutes);
app.use("/api/v1/tables", tableRoutes);
app.use("/api/v1/categories", categoryRoutes);

// --- Error handling (must be last) ---
app.use(notFound);
app.use(errorHandler);

module.exports = app;
