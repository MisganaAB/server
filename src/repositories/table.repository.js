const { supabase } = require("../config/supabase");

async function findAll() {
  const { data, error } = await supabase
    .from("restaurant_tables")
    .select("*")
    .order("table_number", { ascending: true });
  if (error) throw error;
  return data;
}

async function findByToken(qrToken) {
  const { data, error } = await supabase
    .from("restaurant_tables")
    .select("*")
    .eq("qr_token", qrToken)
    .eq("active", true)
    .single();
  if (error) throw error;
  return data;
}

module.exports = { findAll, findByToken };