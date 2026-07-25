const menuService = require("../services/menu.service");
const { success } = require("../utils/response");

async function getAll(req, res, next) {
  try {
    const onlyAvailable = req.query.available === "true";
    const items = await menuService.getAll(onlyAvailable);
    return success(res, 200, items);
  } catch (err) {
    next(err);
  }
}

async function getById(req, res, next) {
  try {
    const item = await menuService.getById(req.params.id);
    return success(res, 200, item);
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const item = await menuService.create(req.body);
    return success(res, 201, item, "Menu item created");
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const item = await menuService.update(req.params.id, req.body);
    return success(res, 200, item, "Menu item updated");
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    await menuService.remove(req.params.id);
    return success(res, 200, null, "Menu item deleted");
  } catch (err) {
    next(err);
  }
}

module.exports = { getAll, getById, create, update, remove };