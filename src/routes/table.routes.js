const router = require("express").Router();
const tableController = require("../controllers/table.controller");
const { authenticate } = require("../middleware/auth");
const { restrictTo } = require("../middleware/roles");

router.get("/", authenticate, restrictTo("admin", "waiter", "cashier"), tableController.getAll);
// Public: resolving a scanned QR code must not require login.
router.get("/:token", tableController.getByToken);

module.exports = router;