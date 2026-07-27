const router = require("express").Router();
const categoryController = require("../controllers/category.controller");
const { authenticate } = require("../middleware/auth");
const { restrictTo } = require("../middleware/roles");

router.get("/", categoryController.getAll); // public, menu browsing
router.post("/", authenticate, restrictTo("admin"), categoryController.create);
router.patch("/:id", authenticate, restrictTo("admin"), categoryController.update);
router.delete("/:id", authenticate, restrictTo("admin"), categoryController.remove);

module.exports = router;