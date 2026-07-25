const { supabase } = require("../config/supabase");

const ORDER_SELECT = "*, restaurant_tables(table_number), order_items(*, menu_items(name, price))";

async function findAll({ status } = {}) {
  let query = supabase.from("orders").select(ORDER_SELECT);
  if (status) query = query.eq("status", status);
  const { data, error } = await query.order("created_at", { ascending: false });
  if (error) throw error;
  return data;
}

async function findById(id) {
  const { data, error } = await supabase.from("orders").select(ORDER_SELECT).eq("id", id).single();
  if (error) throw error;
  return data;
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

async function insertOrderItems(orderId, lineItems) {
  const rows = lineItems.map((li) => ({
    order_id: orderId,
    menu_item_id: li.menu_item_id,
    quantity: li.quantity,
    price: li.price,
    notes: li.notes,
  }));
  const { data, error } = await supabase.from("order_items").insert(rows).select();
  if (error) throw error;
  return data;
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
  create,
  insertOrderItems,
  updateStatus,
  updatePaymentStatus,
  remove,
};