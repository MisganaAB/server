const { error: errorResponse } = require("../utils/response");

/**
 * Restricts a route to specific employee roles.
 * Usage: router.post("/menu", authenticate, restrictTo("admin"), controller.create)
 */
function restrictTo(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return errorResponse(res, 401, "Not authenticated");
    }

    if (!allowedRoles.includes(req.user.role)) {
      return errorResponse(res, 403, "You do not have permission to perform this action");
    }

    next();
  };
}

module.exports = { restrictTo };