const tableRepository = require("../repositories/table.repository");
const { AppError } = require("../middleware/errorHandler");

async function getAll() {
  return tableRepository.findAll();
}

async function getByToken(token) {
  const table = await tableRepository.findByToken(token).catch(() => null);
  if (!table) throw new AppError("Invalid or inactive table QR code", 404);
  return table;
}

module.exports = { getAll, getByToken };