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
  body("table_id").optional({ values: "falsy" }).isUUID().withMessage("table_id must be a valid UUID"),
  body("table_token").optional({ values: "falsy" }).isString().isLength({ min: 8, max: 128 }).withMessage("table_token must be valid"),
  body("table_number").optional({ values: "falsy" }).isInt({ min: 1 }).withMessage("table_number must be positive"),
  body("items").isArray({ min: 1 }).withMessage("items must be a non-empty array"),
  body("items.*.menu_item_id").isUUID().withMessage("Each item needs a valid menu_item_id"),
  body("items.*.quantity")
    .isInt({ min: 1 })
    .withMessage("Each item quantity must be a positive integer"),
  body("customer_note").optional({ values: "falsy" }).isString().isLength({ max: 500 }),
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