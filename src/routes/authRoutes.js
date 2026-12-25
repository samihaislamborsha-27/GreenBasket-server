const express = require("express");
const {
    registerUser,
    loginUser
} = require("../controllers/authController");
const { getCurrentUser } = require("../controllers/userController");
const verifyToken = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/register", registerUser);
router.post("/login", loginUser);
router.get("/me", verifyToken, getCurrentUser);

module.exports = router;
