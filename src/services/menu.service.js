const menuRepository = require("../repositories/menu.repository");
const { AppError } = require("../middleware/errorHandler");

async function getAll(onlyAvailable) {
  return menuRepository.findAll({ onlyAvailable });
}

async function getById(id) {
  const item = await menuRepository.findById(id).catch(() => null);
  if (!item) throw new AppError("Menu item not found", 404);
  return item;
}

async function create(payload) {
  return menuRepository.create(payload);
}

async function update(id, payload) {
  await getById(id); // ensures it exists, throws 404 otherwise
  return menuRepository.update(id, payload);
}

async function remove(id) {
  await getById(id);
  return menuRepository.remove(id);
}

module.exports = { getAll, getById, create, update, remove };