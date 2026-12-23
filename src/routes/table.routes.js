const router = require("express").Router();
const tableController = require("../controllers/table.controller");
const { authenticate } = require("../middleware/auth");
const { restrictTo } = require("../middleware/roles");

router.get("/", tableController.getAll);
router.get("/available", tableController.getAvailable);
router.patch(
  "/:id/active",
  authenticate,
  restrictTo("admin"),
  tableController.setActive,
);
// Public: resolving a scanned QR code must not require login.
router.get("/:token/menu", tableController.getMenuByToken);
router.get("/:token", tableController.getByToken);
router.post("/", authenticate, restrictTo("admin"), tableController.create);
module.exports = router;
