const express = require("express");
const router = express.Router();

const verifyToken = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const {
    initiateSSLCommerz,
    success,
    fail,
    cancel,
    ipn
} = require("../controllers/paymentController");

// Public SSLCommerz callbacks
router.post("/sslcommerz/success", success);
router.post("/sslcommerz/fail", fail);
router.post("/sslcommerz/cancel", cancel);
router.post("/sslcommerz/ipn", ipn);

// Authenticated customer payment initialization
router.post(
    "/sslcommerz/initiate",
    verifyToken,
    authorizeRoles("customer"),
    initiateSSLCommerz
);

module.exports = router;
