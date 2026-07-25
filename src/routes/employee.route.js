const router = require("express").Router();
const employeeController = require("../controllers/employee.controller");
const { authenticate } = require("../middleware/auth");
const { restrictTo } = require("../middleware/roles");

router.get("/", authenticate, restrictTo("admin"), employeeController.getAll);
router.post("/", authenticate, restrictTo("admin"), employeeController.create);
router.patch("/:id", authenticate, restrictTo("admin"), employeeController.update);
router.delete("/:id", authenticate, restrictTo("admin"), employeeController.remove);

module.exports = router;