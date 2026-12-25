const express = require("express");
const {
    getCategories,
    createCategory,
    updateCategory,
    deleteCategory
} = require("../controllers/categoryController");
const verifyToken = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();

router.get("/", getCategories);
router.post("/", verifyToken, authorizeRoles("admin"), createCategory);
router.patch("/:id", verifyToken, authorizeRoles("admin"), updateCategory);
router.delete("/:id", verifyToken, authorizeRoles("admin"), deleteCategory);

module.exports = router;
