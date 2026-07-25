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

  if (Number(amount) !== Number(order.total_price)) {
    throw new AppError("Payment amount does not match order total", 400);
  }

  const payment = await paymentRepository.create({ order_id, method, amount });
  await orderRepository.updatePaymentStatus(order_id, "paid");

  orderSocket.emitPaymentReceived({
    orderId: order_id,
    tableNumber: order.restaurant_tables?.table_number,
  });

  return payment;
}

async function getToday() {
  return paymentRepository.findToday();
}

module.exports = { recordPayment, getToday };