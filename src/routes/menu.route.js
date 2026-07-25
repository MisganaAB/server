const router = require("express").Router();
const menuController = require("../controllers/menu.controller");
const { authenticate } = require("../middleware/auth");
const { restrictTo } = require("../middleware/roles");
const { createMenuItemRules, updateMenuItemRules } = require("../validators/menu.validator");

// Public: customers browsing the menu don't need to be logged in.
router.get("/", menuController.getAll);
router.get("/:id", menuController.getById);

// Staff-only management routes.
router.post("/", authenticate, restrictTo("admin"), createMenuItemRules, menuController.create);
router.patch("/:id", authenticate, restrictTo("admin"), updateMenuItemRules, menuController.update);
router.delete("/:id", authenticate, restrictTo("admin"), menuController.remove);

module.exports = router;