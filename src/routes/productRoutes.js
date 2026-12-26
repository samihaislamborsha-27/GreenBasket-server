const express = require("express");
const router = express.Router();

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
const upload = require("../middleware/upload");

router.get("/", getProducts);
router.get("/my-products", verifyToken, authorizeRoles("storeManager"), getManagerProducts);
router.post("/", verifyToken, authorizeRoles("storeManager"), upload.array("images", 5), createProduct);
router.patch("/:id", verifyToken, authorizeRoles("storeManager"), upload.array("images", 5), updateProduct);
router.delete("/:id", verifyToken, authorizeRoles("storeManager"), deleteProduct);
router.get("/:id", getProductById);

module.exports = router;


