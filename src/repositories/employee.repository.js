const { supabase } = require("../config/supabase");

async function findAll() {
  const { data, error } = await supabase
    .from("employees")
    .select("id, first_name, last_name, email, role, active, created_at")
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data;
}

async function findByEmail(email) {
  const { data, error } = await supabase.from("employees").select("*").eq("email", email).single();
  if (error) throw error;
  return data;
}

async function findByAuthUserId(authUserId) {
  const { data, error } = await supabase
    .from("employees")
    .select("*")
    .eq("auth_user_id", authUserId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

async function findById(id) {
  const { data, error } = await supabase.from("employees").select("*").eq("id", id).single();
  if (error) throw error;
  return data;
}

async function create(payload) {
  const { data, error } = await supabase.from("employees").insert(payload).select().single();
  if (error) throw error;
  return data;
}

async function update(id, payload) {
  const { data, error } = await supabase
    .from("employees")
    .update(payload)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

async function remove(id) {
  // Prefer a soft delete so historical orders still resolve to a name.
  const { error } = await supabase.from("employees").update({ active: false }).eq("id", id);
  if (error) throw error;
  return true;
}

module.exports = { findAll, findByEmail, findByAuthUserId, findById, create, update, remove };