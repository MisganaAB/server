const orderService = require("../services/order.service");
const { success } = require("../utils/response");

async function getAll(req, res, next) {
  try {
    const orders = await orderService.getAll(req.query.status);
    return success(res, 200, orders);
  } catch (err) {
    next(err);
  }
}

async function getById(req, res, next) {
  try {
    const order = await orderService.getById(req.params.id);
    return success(res, 200, order);
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const order = await orderService.create(req.body);
    return success(res, 201, order, "Order placed");
  } catch (err) {
    next(err);
  }
}

async function updateStatus(req, res, next) {
  try {
    const order = await orderService.updateStatus(
      req.params.id,
      req.body.status,
    );
    return success(res, 200, order, "Order status updated");
  } catch (err) {
    next(err);
  }
}

async function cancelOrder(req, res, next) {
  try {
    const order = await orderService.cancelOrder(req.params.id);
    return success(res, 200, order, "Order cancelled");
  } catch (err) {
    next(err);
  }
}

async function getActiveByTable(req, res, next) {
  try {
    const { tableNumber, tableToken, tableId } = req.query;
    const orders = await orderService.getActiveByTable({
      table_number: tableNumber ? Number(tableNumber) : undefined,
      table_token: tableToken,
      table_id: tableId,
    });
    return success(res, 200, orders);
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    await orderService.remove(req.params.id);
    return success(res, 200, null, "Order deleted");
  } catch (err) {
    next(err);
  }
}

module.exports = { getAll, getById, getActiveByTable, create, updateStatus, cancelOrder, remove };
