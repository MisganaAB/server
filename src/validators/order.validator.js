const { body, param, validationResult } = require("express-validator");
const { error: errorResponse } = require("../utils/response");

function handleValidation(req, res, next) {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    return errorResponse(res, 422, result.array()[0].msg);
  }
  next();
}

const createOrderRules = [
  body("table_id").isUUID().withMessage("table_id must be a valid UUID"),
  body("items").isArray({ min: 1 }).withMessage("items must be a non-empty array"),
  body("items.*.menu_item_id").isUUID().withMessage("Each item needs a valid menu_item_id"),
  body("items.*.quantity")
    .isInt({ min: 1 })
    .withMessage("Each item quantity must be a positive integer"),
  body("customer_note").optional().isString().isLength({ max: 500 }),
  handleValidation,
];

const updateStatusRules = [
  param("id").isUUID().withMessage("Invalid order id"),
  body("status")
    .isIn(["pending", "preparing", "ready", "completed", "cancelled"])
    .withMessage("Invalid status value"),
  handleValidation,
];

module.exports = { createOrderRules, updateStatusRules };