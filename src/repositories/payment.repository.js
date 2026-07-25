const { supabase } = require("../config/supabase");

async function create({ order_id, method, amount }) {
  const { data, error } = await supabase
    .from("payments")
    .insert({ order_id, method, amount })
    .select()
    .single();
  if (error) throw error;
  return data;
}

async function findByOrderId(orderId) {
  const { data, error } = await supabase.from("payments").select("*").eq("order_id", orderId);
  if (error) throw error;
  return data;
}

async function findToday() {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const { data, error } = await supabase
    .from("payments")
    .select("*, orders(table_id)")
    .gte("paid_at", startOfDay.toISOString())
    .order("paid_at", { ascending: false });
  if (error) throw error;
  return data;
}

module.exports = { create, findByOrderId, findToday };