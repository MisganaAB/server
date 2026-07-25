const categoryRepository = require("../repositories/category.repository");

async function getAll() {
  return categoryRepository.findAll();
}

async function create(payload) {
  return categoryRepository.create(payload);
}

async function update(id, payload) {
  return categoryRepository.update(id, payload);
}

async function remove(id) {
  return categoryRepository.remove(id);
}

module.exports = { getAll, create, update, remove };