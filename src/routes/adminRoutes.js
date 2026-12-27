const express = require("express");
const router = express.Router();

const verifyToken = require("../middleware/authMiddleware");
const { getAdminOverview } = require("../controllers/adminController");

const verifyAdmin = (req, res, next) => {
    if (!req.user || req.user.role !== "admin") {
        return res.status(403).json({
            success: false,
            message: "Admin access required."
        });
    }

    next();
};

router.get("/overview", verifyToken, verifyAdmin, getAdminOverview);

module.exports = router;
