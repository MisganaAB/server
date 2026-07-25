const tableService = require("../services/table.service");
const { success } = require("../utils/response");

async function getAll(req, res, next) {
  try {
    const tables = await tableService.getAll();
    return success(res, 200, tables);
  } catch (err) {
    next(err);
  }
}

/** Resolves a scanned QR token into a table (used by the customer-facing menu). */
async function getByToken(req, res, next) {
  try {
    const table = await tableService.getByToken(req.params.token);
    return success(res, 200, table);
  } catch (err) {
    next(err);
  }
}

module.exports = { getAll, getByToken };