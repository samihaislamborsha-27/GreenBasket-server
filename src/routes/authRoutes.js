const express = require("express");
const router = express.Router();

const { registerUser, loginUser } = require("../controllers/authController");
const { getCurrentUser, updateProfile } = require("../controllers/userController");
const verifyToken = require("../middleware/authMiddleware");
const upload = require("../middleware/upload");

router.post("/register", upload.single("avatar"), registerUser);
router.post("/login", loginUser);
router.get("/me", verifyToken, getCurrentUser);
router.patch("/profile", verifyToken, upload.single("avatar"), updateProfile);

module.exports = router;
