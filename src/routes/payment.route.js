const router = require("express").Router();
const paymentController = require("../controllers/payment.controller");
const { authenticate } = require("../middleware/auth");
const { restrictTo } = require("../middleware/roles");

router.post("/", authenticate, restrictTo("admin", "cashier"), paymentController.create);
router.get("/today", authenticate, restrictTo("admin", "cashier"), paymentController.getToday);

module.exports = router;