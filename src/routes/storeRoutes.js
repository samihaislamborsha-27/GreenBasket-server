const express = require("express");
const {
    createStore,
    getActiveStores,
    getAllStores,
    updateStoreStatus
} = require("../controllers/storeController");
const verifyToken = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();

router.get("/", getActiveStores);
router.post("/", verifyToken, authorizeRoles("storeManager"), createStore);
router.get("/admin/all", verifyToken, authorizeRoles("admin"), getAllStores);
router.patch("/:id/status", verifyToken, authorizeRoles("admin"), updateStoreStatus);

module.exports = router;
