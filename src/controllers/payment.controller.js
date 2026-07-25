const paymentService = require("../services/payment.service");
const { success, error } = require("../utils/response");

async function create(req, res, next) {
  try {
    const { order_id, method, amount } = req.body;
    if (!order_id || !method || amount === undefined) {
      return error(res, 400, "order_id, method and amount are required");
    }
    const payment = await paymentService.recordPayment({ order_id, method, amount });
    return success(res, 201, payment, "Payment recorded");
  } catch (err) {
    next(err);
  }
}

async function getToday(req, res, next) {
  try {
    const payments = await paymentService.getToday();
    return success(res, 200, payments);
  } catch (err) {
    next(err);
  }
}

module.exports = { create, getToday };