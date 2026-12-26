const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
require("dotenv").config();

const User = require("./src/models/User");

async function createAdmin() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    const email = "admin@greenbasket.com";
    const password = "GreenBasket@2026";

    const existing = await User.findOne({ email });

    if (existing) {
      existing.role = "admin";
      existing.isActive = true;
      existing.passwordHash = await bcrypt.hash(password, 12);
      await existing.save();
      console.log("Admin account updated successfully!");
    } else {
      await User.create({
        name: "GreenBasket Admin",
        email,
        passwordHash: await bcrypt.hash(password, 12),
        role: "admin",
        isActive: true
      });
      console.log("Admin account created successfully!");
    }

    console.log("Email:", email);
    console.log("Password:", password);
  } catch (error) {
    console.error(error);
  } finally {
    await mongoose.disconnect();
  }
}

createAdmin();
