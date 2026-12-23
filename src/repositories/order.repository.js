const { supabase } = require("../config/supabase");

const ORDER_SELECT = "*, restaurant_tables(table_number), order_items(*, menu_items(name, price))";
const ORDER_FALLBACK_SELECT = "*, restaurant_tables(table_number)";

function formatOrder(order) {
  if (!order) return order;
  let items = order.order_items || [];
  let note = order.customer_note || "";

  if ((!items || items.length === 0) && typeof note === "string" && note.startsWith("{")) {
    try {
      const parsed = JSON.parse(note);
      if (parsed && Array.isArray(parsed.items)) {
        items = parsed.items;
        note = parsed.note || "";
      }
    } catch {}
  }

  const normalizedItems = (items || []).map((it) => ({
    ...it,
    menu_item_id: it.menu_item_id || it.id,
    quantity: it.quantity,
    price: it.price,
    name: it.menuItem?.name || it.menu_items?.name || it.name || "Item",
    menuItem: it.menuItem || it.menu_items || {
      name: it.name || "Item",
      price: it.price || 0,
    },
    menu_items: it.menu_items || it.menuItem || {
      name: it.name || "Item",
      price: it.price || 0,
    },
  }));

  return {
    ...order,
    customer_note: note,
    order_items: normalizedItems,
    items: normalizedItems,
    tableNumber: order.tableNumber ?? order.restaurant_tables?.table_number,
    createdAt: order.createdAt || order.created_at,
  };
}

async function findAll({ status } = {}) {
  let query = supabase.from("orders").select(ORDER_SELECT);
  if (status) query = query.eq("status", status);
  let { data, error } = await query.order("created_at", { ascending: false });

  // If order_items table relationship fails, fall back to simple select
  if (error) {
    let fallbackQuery = supabase.from("orders").select(ORDER_FALLBACK_SELECT);
    if (status) fallbackQuery = fallbackQuery.eq("status", status);
    const fallbackRes = await fallbackQuery.order("created_at", { ascending: false });
    if (fallbackRes.error) throw fallbackRes.error;
    data = fallbackRes.data;
  }

  return (data || []).map(formatOrder);
}

async function findById(id) {
  let { data, error } = await supabase.from("orders").select(ORDER_SELECT).eq("id", id).single();
  if (error) {
    const fallbackRes = await supabase.from("orders").select(ORDER_FALLBACK_SELECT).eq("id", id).single();
    if (fallbackRes.error) throw fallbackRes.error;
    data = fallbackRes.data;
  }
  return formatOrder(data);
}

async function findPendingByTable({ tableId, tableNumber }) {
  if (tableId) {
    let query = supabase
      .from("orders")
      .select(ORDER_SELECT)
      .eq("table_id", tableId)
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(1);

    let { data, error } = await query;
    if (error) {
      const fallbackQuery = supabase
        .from("orders")
        .select(ORDER_FALLBACK_SELECT)
        .eq("table_id", tableId)
        .eq("status", "pending")
        .order("created_at", { ascending: false })
        .limit(1);
      const fallbackRes = await fallbackQuery;
      if (!fallbackRes.error) data = fallbackRes.data;
    }

    if (data && data.length > 0) {
      return formatOrder(data[0]);
    }
  }

  if (tableNumber !== undefined && tableNumber !== null) {
    let query = supabase
      .from("orders")
      .select(ORDER_SELECT)
      .eq("status", "pending")
      .order("created_at", { ascending: false });

    let { data, error } = await query;
    if (error) {
      const fallbackQuery = supabase
        .from("orders")
        .select(ORDER_FALLBACK_SELECT)
        .eq("status", "pending")
        .order("created_at", { ascending: false });
      const fallbackRes = await fallbackQuery;
      if (!fallbackRes.error) data = fallbackRes.data;
    }

    const match = (data || [])
      .map(formatOrder)
      .find(
        (o) =>
          Number(o.tableNumber ?? o.restaurant_tables?.table_number) ===
          Number(tableNumber),
      );
    if (match) return match;
  }

  return null;
}

async function findActiveByTable({ tableId, tableNumber }) {
  const activeStatuses = ["pending", "preparing", "ready"];
  let results = [];

  if (tableId) {
    let query = supabase
      .from("orders")
      .select(ORDER_SELECT)
      .eq("table_id", tableId)
      .in("status", activeStatuses)
      .order("created_at", { ascending: false });

    let { data, error } = await query;
    if (error) {
      const fallbackQuery = supabase
        .from("orders")
        .select(ORDER_FALLBACK_SELECT)
        .eq("table_id", tableId)
        .in("status", activeStatuses)
        .order("created_at", { ascending: false });
      const fallbackRes = await fallbackQuery;
      if (!fallbackRes.error) data = fallbackRes.data;
    }

    if (data && data.length > 0) {
      results = data.map(formatOrder);
    }
  }

  if (results.length === 0 && tableNumber !== undefined && tableNumber !== null) {
    let query = supabase
      .from("orders")
      .select(ORDER_SELECT)
      .in("status", activeStatuses)
      .order("created_at", { ascending: false });

    let { data, error } = await query;
    if (error) {
      const fallbackQuery = supabase
        .from("orders")
        .select(ORDER_FALLBACK_SELECT)
        .in("status", activeStatuses)
        .order("created_at", { ascending: false });
      const fallbackRes = await fallbackQuery;
      if (!fallbackRes.error) data = fallbackRes.data;
    }

    results = (data || [])
      .map(formatOrder)
      .filter(
        (o) =>
          Number(o.tableNumber ?? o.restaurant_tables?.table_number) ===
          Number(tableNumber),
      );
  }

  return results;
}

async function create({ table_id, customer_note, total_price }) {
  const { data, error } = await supabase
    .from("orders")
    .insert({
      table_id,
      customer_note: customer_note || null,
      total_price,
      status: "pending",
      payment_status: "unpaid",
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

async function updateOrderDetails(orderId, { total_price, customer_note }) {
  const { data, error } = await supabase
    .from("orders")
    .update({
      total_price,
      customer_note: customer_note || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", orderId)
    .select()
    .single();
  if (error) throw error;
  return data;
}

async function clearOrderItems(orderId) {
  try {
    await supabase.from("order_items").delete().eq("order_id", orderId);
  } catch (err) {
    console.warn("Could not delete from order_items table:", err.message);
  }
}

async function insertOrderItems(orderId, lineItems, customNote = null) {
  const rows = lineItems.map((li) => ({
    order_id: orderId,
    menu_item_id: li.menu_item_id,
    quantity: li.quantity,
    price: li.price,
    notes: li.notes,
  }));

  try {
    const { data, error } = await supabase.from("order_items").insert(rows).select("*, menu_items(name, price)");
    if (!error && data && data.length > 0) return data;
  } catch (e) {
    // order_items table missing in Supabase
  }

  // Fallback: serialize items inside orders.customer_note so items are never lost
  try {
    let noteToSave = customNote;
    if (noteToSave === null || noteToSave === undefined) {
      const { data: order } = await supabase.from("orders").select("customer_note").eq("id", orderId).single();
      let currentNote = order?.customer_note || "";
      if (currentNote.startsWith("{")) {
        try { currentNote = JSON.parse(currentNote).note || ""; } catch {}
      }
      noteToSave = currentNote;
    }
    const notePayload = JSON.stringify({ note: noteToSave, items: lineItems });
    await supabase.from("orders").update({ customer_note: notePayload }).eq("id", orderId);
  } catch (err) {
    console.warn("Could not persist items to customer_note fallback:", err.message);
  }

  return lineItems;
}

async function updateStatus(id, status) {
  const { data, error } = await supabase
    .from("orders")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

async function updatePaymentStatus(id, payment_status) {
  const { data, error } = await supabase
    .from("orders")
    .update({ payment_status, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

async function remove(id) {
  const { error } = await supabase.from("orders").delete().eq("id", id);
  if (error) throw error;
  return true;
}

module.exports = {
  findAll,
  findById,
  findPendingByTable,
  findActiveByTable,
  create,
  updateOrderDetails,
  clearOrderItems,
  insertOrderItems,
  updateStatus,
  updatePaymentStatus,
  remove,
};