const orderRepository = require("../repositories/order.repository");
const menuRepository = require("../repositories/menu.repository");
const tableRepository = require("../repositories/table.repository");
const { supabase } = require("../config/supabase");
const { calculateTotal } = require("../utils/calculateTotal");
const { AppError } = require("../middleware/errorHandler");
const orderSocket = require("../sockets/order.socket");

async function getTaxPercentage() {
  const { data } = await supabase
    .from("settings")
    .select("tax_percentage")
    .limit(1)
    .single();
  return data?.tax_percentage ? Number(data.tax_percentage) : 0;
}

async function getAll(status) {
  return orderRepository.findAll({ status });
}

async function getById(id) {
  const order = await orderRepository.findById(id).catch(() => null);
  if (!order) throw new AppError("Order not found", 404);
  return order;
}

/**
 * Creates an order + its line items, then notifies the kitchen in real time.
 */
async function create({ table_id, items, customer_note }) {
  const tables = await tableRepository.findAll();
  const table = tables.find((t) => t.id === table_id && t.active);
  if (!table) throw new AppError("Table not found or inactive", 404);

  const menuItemIds = items.map((i) => i.menu_item_id);
  const menuItems = await menuRepository.findByIds(menuItemIds);

  const unavailable = menuItems.find((m) => !m.available);
  if (unavailable) {
    throw new AppError(`"${unavailable.name}" is currently unavailable`, 400);
  }

  const taxPercentage = await getTaxPercentage();
  const { total, lineItems } = calculateTotal(items, menuItems, taxPercentage);

  const order = await orderRepository.create({
    table_id,
    customer_note,
    total_price: total,
  });

  const orderItems = await orderRepository.insertOrderItems(
    order.id,
    lineItems,
  );

  const fullOrder = {
    ...order,
    order_items: orderItems,
    restaurant_tables: { table_number: table.table_number },
  };

  // Real-time: tell the kitchen a new order just came in.
  orderSocket.emitNewOrder(fullOrder);

  return fullOrder;
}

/**
 * Updates order status (pending -> preparing -> ready -> completed/cancelled)
 * and notifies the relevant table via Socket.IO.
 */
async function updateStatus(id, status) {
  const existing = await getById(id);

  const validTransitions = {
    pending: ["preparing", "cancelled"],
    preparing: ["ready", "cancelled"],
    ready: ["completed"],
    completed: [],
    cancelled: [],
  };

  if (!validTransitions[existing.status].includes(status)) {
    throw new AppError(
      `Cannot move order from "${existing.status}" to "${status}"`,
      400,
    );
  }

  const updated = await orderRepository.updateStatus(id, status);

  orderSocket.emitOrderStatusUpdate({
    orderId: updated.id,
    tableNumber: existing.restaurant_tables?.table_number,
    status: updated.status,
  });

  return updated;
}

async function remove(id) {
  await getById(id);
  return orderRepository.remove(id);
}

module.exports = { getAll, getById, create, updateStatus, remove };
