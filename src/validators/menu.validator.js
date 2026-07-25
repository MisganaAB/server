const { body, validationResult } = require("express-validator");
const { error: errorResponse } = require("../utils/response");

function handleValidation(req, res, next) {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    return errorResponse(res, 422, result.array()[0].msg);
  }
  next();
}

const createMenuItemRules = [
  body("category_id").isUUID().withMessage("category_id must be a valid UUID"),
  body("name").isString().trim().notEmpty().withMessage("name is required"),
  body("price").isFloat({ gt: 0 }).withMessage("price must be a positive number"),
  body("description").optional().isString(),
  body("image_url").optional().isURL().withMessage("image_url must be a valid URL"),
  body("preparation_time").optional().isInt({ min: 0 }),
  handleValidation,
];

const updateMenuItemRules = [
  body("name").optional().isString().trim().notEmpty(),
  body("price").optional().isFloat({ gt: 0 }),
  body("available").optional().isBoolean(),
  handleValidation,
];

module.exports = { createMenuItemRules, updateMenuItemRules };