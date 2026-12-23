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
async function create({ table_id, table_number, table_token, items, customer_note }) {
  let table = null;

  if (table_token) {
    table = await tableRepository.findByToken(table_token).catch(() => null);
  }

  if (!table && table_id) {
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(table_id);
    if (isUUID) {
      table = await tableRepository.findById(table_id).catch(() => null);
    } else if (!table_number) {
      table = await tableRepository.findByNumber(table_id).catch(() => null);
    }
  }

  if (!table && table_number !== undefined && table_number !== null) {
    table = await tableRepository.findOrCreateByNumber(table_number).catch(() => null);
  }

  if (!table) {
    throw new AppError(
      `Table ${table_number || table_id || ""} not found or inactive`,
      404,
    );
  }

  // Check if an existing order for this table is currently pending in the kitchen queue.
  // If so, merge new items into the existing order before the kitchen starts preparing.
  const existingPendingOrder = await orderRepository.findPendingByTable({
    tableId: table.id,
    tableNumber: table.table_number,
  });

  if (existingPendingOrder) {
    const existingItems =
      existingPendingOrder.items || existingPendingOrder.order_items || [];

    // Combine item quantities
    const mergedMap = new Map();
    for (const it of existingItems) {
      const mid = String(it.menu_item_id || it.id);
      const qty = Number(it.quantity || 1);
      mergedMap.set(mid, (mergedMap.get(mid) || 0) + qty);
    }

    for (const it of items) {
      const mid = String(it.menu_item_id);
      const qty = Number(it.quantity || 1);
      mergedMap.set(mid, (mergedMap.get(mid) || 0) + qty);
    }

    const allMenuItemIds = Array.from(mergedMap.keys());
    const menuItems = await menuRepository.findByIds(allMenuItemIds);

    const unavailable = menuItems.find((m) => !m.available);
    if (unavailable) {
      throw new AppError(`"${unavailable.name}" is currently unavailable`, 400);
    }

    const combinedList = [];
    for (const [mid, qty] of mergedMap.entries()) {
      combinedList.push({ menu_item_id: mid, quantity: qty });
    }

    const taxPercentage = await getTaxPercentage();
    const { total, lineItems } = calculateTotal(combinedList, menuItems, taxPercentage);

    let combinedNote = existingPendingOrder.customer_note || "";
    if (customer_note && customer_note.trim()) {
      combinedNote = combinedNote
        ? `${combinedNote}; ${customer_note.trim()}`
        : customer_note.trim();
    }

    await orderRepository.updateOrderDetails(existingPendingOrder.id, {
      total_price: total,
      customer_note: combinedNote,
    });

    await orderRepository.clearOrderItems(existingPendingOrder.id);

    const itemsWithDetails = lineItems.map((oi) => {
      const mi = menuItems.find((m) => String(m.id) === String(oi.menu_item_id));
      return {
        ...oi,
        name: mi?.name || "Item",
        menuItem: {
          name: mi?.name || "Item",
          price: Number(oi.price || mi?.price || 0),
        },
        menu_items: {
          name: mi?.name || "Item",
          price: Number(oi.price || mi?.price || 0),
        },
      };
    });

    await orderRepository.insertOrderItems(
      existingPendingOrder.id,
      itemsWithDetails,
      combinedNote,
    );

    const mergedOrder = {
      ...existingPendingOrder,
      total_price: total,
      totalPrice: total,
      customer_note: combinedNote,
      items: itemsWithDetails,
      order_items: itemsWithDetails,
      tableNumber: table.table_number,
      restaurant_tables: { table_number: table.table_number },
      status: "pending",
      updated_at: new Date().toISOString(),
    };

    // Emit updates to kitchen and table
    orderSocket.emitOrderUpdated(mergedOrder);
    orderSocket.emitNewOrder(mergedOrder);

    return mergedOrder;
  }

  const menuItemIds = items.map((i) => i.menu_item_id);
  const menuItems = await menuRepository.findByIds(menuItemIds);

  const unavailable = menuItems.find((m) => !m.available);
  if (unavailable) {
    throw new AppError(`"${unavailable.name}" is currently unavailable`, 400);
  }

  const taxPercentage = await getTaxPercentage();
  const { total, lineItems } = calculateTotal(items, menuItems, taxPercentage);

  const order = await orderRepository.create({
    table_id: table.id,
    customer_note,
    total_price: total,
  });

  const itemsWithDetails = lineItems.map((oi) => {
    const mi = menuItems.find((m) => m.id === oi.menu_item_id);
    return {
      ...oi,
      name: mi?.name || "Item",
      menuItem: {
        name: mi?.name || "Item",
        price: Number(oi.price || mi?.price || 0),
      },
      menu_items: {
        name: mi?.name || "Item",
        price: Number(oi.price || mi?.price || 0),
      },
    };
  });

  const orderItems = await orderRepository.insertOrderItems(
    order.id,
    itemsWithDetails,
  );

  const fullOrder = {
    ...order,
    tableNumber: table.table_number,
    createdAt: order.created_at,
    items: itemsWithDetails,
    order_items: itemsWithDetails,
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

  const currentStatus = (existing.status || "").toLowerCase();
  const targetStatus = (status || "").toLowerCase();

  const validTransitions = {
    pending: ["preparing", "cancelled"],
    preparing: ["ready", "cancelled"],
    ready: ["completed", "cancelled"],
    completed: [],
    cancelled: [],
  };

  if (!validTransitions[currentStatus]?.includes(targetStatus)) {
    throw new AppError(
      `Cannot move order from "${existing.status}" to "${status}"`,
      400,
    );
  }

  const updated = await orderRepository.updateStatus(id, targetStatus);

  const tableNumber =
    existing.tableNumber ??
    existing.restaurant_tables?.table_number ??
    existing.table_number;

  orderSocket.emitOrderStatusUpdate({
    orderId: updated.id,
    tableNumber,
    status: (updated.status || "").toUpperCase(),
  });

  return updated;
}

async function cancelOrder(id) {
  const existing = await getById(id);

  const currentStatus = (existing.status || "").toLowerCase();
  if (currentStatus === "cancelled") {
    return existing;
  }

  if (currentStatus !== "pending") {
    throw new AppError(
      `Cannot cancel order once it is in the kitchen / being prepared (Current status: "${currentStatus}")`,
      400,
    );
  }

  const updated = await orderRepository.updateStatus(id, "cancelled");

  const tableNumber =
    existing.tableNumber ??
    existing.restaurant_tables?.table_number ??
    existing.table_number;

  orderSocket.emitOrderStatusUpdate({
    orderId: updated.id,
    tableNumber,
    status: "CANCELLED",
  });

  return {
    ...updated,
    tableNumber,
    status: "cancelled",
    restaurant_tables: existing.restaurant_tables,
  };
}

async function remove(id) {
  await getById(id);
  return orderRepository.remove(id);
}

async function getActiveByTable({ table_id, table_number, table_token }) {
  let table = null;
  if (table_token) {
    table = await tableRepository.findByToken(table_token).catch(() => null);
  }
  if (!table && table_id) {
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(table_id);
    if (isUUID) {
      table = await tableRepository.findById(table_id).catch(() => null);
    } else if (!table_number) {
      table = await tableRepository.findByNumber(table_id).catch(() => null);
    }
  }
  if (!table && table_number !== undefined && table_number !== null) {
    table = await tableRepository.findByNumber(table_number).catch(() => null);
  }

  const tableId = table?.id || table_id;
  const tableNum = table?.table_number ?? table_number;

  return orderRepository.findActiveByTable({
    tableId,
    tableNumber: tableNum,
  });
}

module.exports = { getAll, getById, getActiveByTable, create, updateStatus, cancelOrder, remove };
