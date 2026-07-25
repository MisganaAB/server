const categoryService = require("../services/category.service");
const { success } = require("../utils/response");

async function getAll(req, res, next) {
  try {
    const categories = await categoryService.getAll();
    return success(res, 200, categories);
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const category = await categoryService.create(req.body);
    return success(res, 201, category, "Category created");
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const category = await categoryService.update(req.params.id, req.body);
    return success(res, 200, category, "Category updated");
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    await categoryService.remove(req.params.id);
    return success(res, 200, null, "Category deleted");
  } catch (err) {
    next(err);
  }
}

module.exports = { getAll, create, update, remove };