const express = require("express");
const {
    getProducts,
    getProductById,
    getManagerProducts,
    createProduct,
    updateProduct,
    deleteProduct
} = require("../controllers/productController");

const verifyToken = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();

router.get("/", getProducts);
router.get("/my-products", verifyToken, authorizeRoles("storeManager"), getManagerProducts);
router.post("/", verifyToken, authorizeRoles("storeManager"), createProduct);
router.patch("/:id", verifyToken, authorizeRoles("storeManager"), updateProduct);
router.delete("/:id", verifyToken, authorizeRoles("storeManager"), deleteProduct);
router.get("/:id", getProductById);

module.exports = router;
