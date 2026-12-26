const express = require("express");
const router = express.Router();

router.get("/", (req, res) => {
    res.json({
        success: true,
        project: "GreenBasket",
        description: "Smart Grocery Marketplace and Delivery System",
        version: "1.0.0",
        endpoints: {
            authentication: [
                "POST /api/auth/register",
                "POST /api/auth/login",
                "GET /api/auth/me"
            ],
            stores: [
                "GET /api/stores",
                "POST /api/stores"
            ],
            categories: [
                "GET /api/categories"
            ],
            products: [
                "GET /api/products",
                "GET /api/products/:id"
            ],
            orders: [
                "POST /api/orders",
                "GET /api/orders",
                "GET /api/orders/:id"
            ]
        }
    });
});

module.exports = router;
