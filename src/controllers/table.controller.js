const tableService = require("../services/table.service");
const menuService = require("../services/menu.service");
const categoryService = require("../services/category.service");
const { success } = require("../utils/response");

async function getAll(req, res, next) {
  try {
    const tables = await tableService.getAll();
    return success(res, 200, tables);
  } catch (err) {
    next(err);
  }
}

async function getAvailable(req, res, next) {
  try {
    const tables = await tableService.getAvailable();
    return success(res, 200, tables);
  } catch (err) {
    next(err);
  }
}

async function getByToken(req, res, next) {
  try {
    const table = await tableService.getByToken(req.params.token);
    return success(res, 200, table);
  } catch (err) {
    next(err);
  }
}

async function getMenuByToken(req, res, next) {
  try {
    const table = await tableService.getByToken(req.params.token);
    const [menuItems, categories] = await Promise.all([
      menuService.getAll(true),
      categoryService.getAll(),
    ]);
    return success(res, 200, { table, menuItems, categories });
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const { table_number } = req.body;
    const table = await tableService.create(table_number);
    return success(res, 201, table);
  } catch (err) {
    next(err);
  }
}

async function setActive(req, res, next) {
  try {
    const table = await tableService.setActive(req.params.id, req.body.active);
    return success(res, 200, table, "Table status updated");
  } catch (err) {
    next(err);
  }
}

module.exports = { getAll, getAvailable, getByToken, getMenuByToken, create, setActive };
