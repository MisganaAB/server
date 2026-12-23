const { nanoid } = require("nanoid");
const tableRepository = require("../repositories/table.repository");
const { AppError } = require("../middleware/errorHandler");

async function getAll() {
  return tableRepository.findAll();
}

async function getAvailable() {
  return tableRepository.findAvailable();
}

async function getByToken(token) {
  const table = await tableRepository.findByToken(token).catch(() => null);
  if (!table) throw new AppError("Invalid or inactive table QR code", 404);
  return table;
}

async function create(tableNumber) {
  const parsed = parseInt(String(tableNumber).trim(), 10);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new AppError("Table number must be a positive integer", 400);
  }

  const tables = await tableRepository.findAll();
  const existing = tables.find((t) => Number(t.table_number) === parsed);
  if (existing) {
    if (!existing.active) {
      return await tableRepository.setActive(existing.id, true);
    }
    throw new AppError(`Table ${parsed} already exists`, 400);
  }

  const qr_token = nanoid(12); // e.g. "V1StGXR8_Z5j" — short, URL-safe, effectively collision-free
  return tableRepository.create({ table_number: parsed, qr_token, active: true });
}

async function setActive(id, active) {
  if (typeof active !== "boolean") {
    throw new AppError("active must be a boolean", 400);
  }
  const table = await tableRepository.setActive(id, active).catch(() => null);
  if (!table) throw new AppError("Table not found", 404);
  return table;
}

module.exports = { getAll, getAvailable, getByToken, create, setActive };