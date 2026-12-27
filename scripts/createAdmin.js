const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../.env") });

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../src/models/User");

async function main() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error("MONGODB_URI was not loaded from server/.env");
  }

  await mongoose.connect(uri);
  console.log("MongoDB connected!");

  const email = "admin@greenbasket.com";
  const passwordHash = await bcrypt.hash("GreenBasket@2026", 12);

  await User.findOneAndUpdate(
    { email },
    {
      $set: {
        name: "GreenBasket Admin",
        email,
        passwordHash,
        role: "admin",
        isActive: true
      }
    },
    { upsert: true, returnDocument: "after", runValidators: true }
  );

  console.log("SUCCESS: Admin account created/updated!");
  console.log("Email:", email);
  console.log("Password: GreenBasket@2026");

  await mongoose.disconnect();
}

main().catch(async error => {
  console.error("FAILED:", error.message);
  await mongoose.disconnect();
  process.exit(1);
});

