const { supabase } = require("../config/supabase");

async function findAll({ onlyAvailable = false } = {}) {
  let query = supabase.from("menu_items").select("*, categories(id, name)");
  if (onlyAvailable) query = query.eq("available", true);
  const { data, error } = await query.order("created_at", { ascending: true });
  if (error) throw error;
  return data;
}

async function findById(id) {
  const { data, error } = await supabase
    .from("menu_items")
    .select("*, categories(id, name)")
    .eq("id", id)
    .single();
  if (error) throw error;
  return data;
}

async function findByIds(ids) {
  const { data, error } = await supabase.from("menu_items").select("*").in("id", ids);
  if (error) throw error;
  return data;
}

async function create(payload) {
  const { data, error } = await supabase.from("menu_items").insert(payload).select().single();
  if (error) throw error;
  return data;
}

async function update(id, payload) {
  const { data, error } = await supabase
    .from("menu_items")
    .update({ ...payload, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

async function remove(id) {
  const { error } = await supabase.from("menu_items").delete().eq("id", id);
  if (error) throw error;
  return true;
}

module.exports = { findAll, findById, findByIds, create, update, remove };