const { nanoid } = require("nanoid");
const { supabase } = require("../config/supabase");

async function findAll() {
  const { data, error } = await supabase
    .from("restaurant_tables")
    .select("*")
    .order("table_number", { ascending: true });
  if (error) throw error;
  return data;
}

async function findAvailable() {
  const tables = await findAll();
  const linkedTables = tables.filter((table) => table.active && table.qr_token);
  const availableTables = tables.filter((table) => table.active);

  return {
    tables: availableTables,
    counts: {
      total: tables.length,
      linked: linkedTables.length,
      available: availableTables.length,
    },
  };
}

async function findByToken(identifier) {
  if (!identifier) return null;
  const str = String(identifier).trim();
  const tables = await findAll();
  // 1. Match by qr_token
  let match = tables.find((t) => t.active && t.qr_token === str);
  if (match) return match;
  // 2. Match by id (UUID)
  match = tables.find((t) => t.active && t.id === str);
  if (match) return match;
  // 3. Match by table_number
  match = tables.find((t) => t.active && String(t.table_number) === str);
  if (match) return match;
  return null;
}

async function findByNumber(tableNumber) {
  const normalizedTableNumber = String(tableNumber).trim();
  const tables = await findAll();
  return tables.find(
    (table) =>
      table.active === true &&
      String(table.table_number).trim() === normalizedTableNumber,
  ) || null;
}

async function findOrCreateByNumber(tableNumber) {
  const normalizedTableNumber = String(tableNumber).trim();
  const parsed = parseInt(normalizedTableNumber, 10);
  if (!Number.isInteger(parsed) || parsed < 1) return null;

  const tables = await findAll();
  const existing = tables.find(
    (table) => String(table.table_number).trim() === String(parsed),
  );
  if (existing) {
    if (existing.active) return existing;
    // If the table was in the DB but inactive, re-activate it for the active order
    return setActive(existing.id, true).catch(() => existing);
  }

  const qr_token = nanoid(12);
  const created = await create({ table_number: parsed, qr_token }).catch(() => null);
  return created;
}

async function findById(id) {
  const { data, error } = await supabase
    .from("restaurant_tables")
    .select("*")
    .eq("id", id)
    .eq("active", true)
    .single();
  if (error) throw error;
  return data;
}

async function create({ table_number, qr_token, active = true }) {
  const { data, error } = await supabase
    .from("restaurant_tables")
    .insert({ table_number, qr_token, active })
    .select()
    .single();
  if (error) {
    const err = new Error(error.message || "Failed to create table");
    err.statusCode = 400;
    err.isOperational = true;
    throw err;
  }
  return data;
}

async function setActive(id, active) {
  const { data, error } = await supabase
    .from("restaurant_tables")
    .update({ active })
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

module.exports = {
  findAll,
  findAvailable,
  findByToken,
  findByNumber,
  findOrCreateByNumber,
  findById,
  create,
  setActive,
};