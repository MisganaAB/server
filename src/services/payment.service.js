const paymentRepository = require("../repositories/payment.repository");
const orderRepository = require("../repositories/order.repository");
const { AppError } = require("../middleware/errorHandler");
const orderSocket = require("../sockets/order.socket");

async function recordPayment({ order_id, method, amount }) {
  const order = await orderRepository.findById(order_id).catch(() => null);
  if (!order) throw new AppError("Order not found", 404);

  if (order.payment_status === "paid") {
    throw new AppError("Order has already been paid", 400);
  }

  const expectedAmount = Number(order.total_price);
  const paidAmount = Number(amount);
  if (Math.abs(paidAmount - expectedAmount) > 0.05) {
    throw new AppError("Payment amount does not match order total", 400);
  }

  const payment = await paymentRepository.create({
    order_id,
    method: method || "cash",
    amount: expectedAmount,
  });
  await orderRepository.updatePaymentStatus(order_id, "paid");
  await orderRepository.updateStatus(order_id, "completed");

  orderSocket.emitPaymentReceived({
    orderId: order_id,
    tableNumber: order.restaurant_tables?.table_number,
    amount: expectedAmount,
  });

  orderSocket.emitOrderStatusUpdate({
    orderId: order_id,
    tableNumber: order.restaurant_tables?.table_number,
    status: "completed",
  });

  return payment;
}

async function getToday() {
  return paymentRepository.findToday();
}

module.exports = { recordPayment, getToday };