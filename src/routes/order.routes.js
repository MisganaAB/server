const router = require("express").Router();
const orderController = require("../controllers/order.controller");
const { authenticate } = require("../middleware/auth");
const { restrictTo } = require("../middleware/roles");
const { createOrderRules, updateStatusRules } = require("../validators/order.validator");

// Public: customers place orders from their table without logging in.
router.post("/", createOrderRules, orderController.create);

// Public: customers can fetch active orders for their table
router.get("/active", orderController.getActiveByTable);

// Public: customers can cancel their pending order before the kitchen starts preparing.
router.patch("/:id/cancel", orderController.cancelOrder);

// Staff-only: viewing and managing the order queue.
router.get("/", authenticate, orderController.getAll);
router.get("/:id", authenticate, orderController.getById);
router.patch(
  "/:id/status",
  authenticate,
  restrictTo("admin", "kitchen", "waiter", "cashier"),
  updateStatusRules,
  orderController.updateStatus
);
router.delete("/:id", authenticate, restrictTo("admin"), orderController.remove);

module.exports = router;