require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const User = require("../src/models/User");
const Store = require("../src/models/Store");
const Category = require("../src/models/Category");
const Product = require("../src/models/Product");

const seedDatabase = async () => {
    try {
        if (!process.env.MONGODB_URI) {
            throw new Error("MONGODB_URI is missing.");
        }

        await mongoose.connect(process.env.MONGODB_URI);
        console.log("MongoDB connected for seeding...");

        let manager = await User.findOne({
            email: "manager@greenbasket.com"
        });

        if (!manager) {
            const demoPassword = process.env.DEMO_MANAGER_PASSWORD;

            if (!demoPassword) {
                throw new Error(
                    "Set DEMO_MANAGER_PASSWORD in .env before creating the demo manager."
                );
            }

            const passwordHash = await bcrypt.hash(demoPassword, 10);

            manager = await User.create({
                name: "GreenBasket Store Manager",
                email: "manager@greenbasket.com",
                passwordHash,
                role: "storeManager",
                isActive: true
            });
        }

        let store = await Store.findOne({
            manager: manager._id
        });

        if (!store) {
            store = await Store.create({
                name: "GreenBasket Fresh Store",
                description: "Fresh groceries for everyday living.",
                manager: manager._id,
                address: "Dhaka, Bangladesh",
                phone: "01700000000",
                status: "active",
                isActive: true
            });
        } else {
            store.status = "active";
            store.isActive = true;
            await store.save();
        }

        const categoryData = [
            { name: "Fruits", description: "Fresh seasonal fruits." },
            { name: "Vegetables", description: "Fresh farm vegetables." },
            { name: "Dairy", description: "Milk and dairy products." },
            { name: "Meat & Fish", description: "Fresh meat and fish." },
            { name: "Snacks", description: "Snacks and quick bites." },
            { name: "Beverages", description: "Drinks and beverages." }
        ];

        const categories = {};

        for (const item of categoryData) {
            categories[item.name] = await Category.findOneAndUpdate(
                { name: item.name },
                { ...item, isActive: true },
                { new: true, upsert: true, setDefaultsOnInsert: true }
            );
        }

        const productData = [
            ["Fresh Apple", "Crispy and juicy apples.", "Fruits", 250, "kg", 40],
            ["Fresh Banana", "Naturally sweet bananas.", "Fruits", 80, "dozen", 60],
            ["Sweet Orange", "Fresh juicy oranges.", "Fruits", 180, "kg", 35],
            ["Fresh Potato", "Quality farm potatoes.", "Vegetables", 40, "kg", 100],
            ["Fresh Tomato", "Red ripe tomatoes.", "Vegetables", 60, "kg", 70],
            ["Fresh Carrot", "Crunchy fresh carrots.", "Vegetables", 90, "kg", 45],
            ["Fresh Milk", "Pure fresh milk.", "Dairy", 90, "liter", 50],
            ["Farm Eggs", "Farm fresh eggs.", "Dairy", 140, "dozen", 30],
            ["Butter", "Creamy dairy butter.", "Dairy", 180, "pack", 20],
            ["Fresh Chicken", "Fresh chicken meat.", "Meat & Fish", 280, "kg", 25],
            ["Potato Chips", "Crunchy salted potato chips.", "Snacks", 40, "pack", 80],
            ["Orange Juice", "Refreshing orange juice.", "Beverages", 120, "bottle", 40]
        ];

        for (const [name, description, categoryName, price, unit, stock] of productData) {
            await Product.findOneAndUpdate(
                { name, store: store._id },
                {
                    $set: {
                        name,
                        description,
                        category: categories[categoryName]._id,
                        store: store._id,
                        price,
                        unit,
                        stock,
                        isActive: true
                    },
                    $setOnInsert: {
                        discount: 0,
                        images: []
                    }
                },
                {
                    new: true,
                    upsert: true,
                    setDefaultsOnInsert: true
                }
            );
        }

        console.log("Database seeding completed!");
        console.log("Categories:", await Category.countDocuments());
        console.log("Products:", await Product.countDocuments());
        console.log("Active store:", store.name);
        console.log("Demo manager:", manager.email);

    } catch (error) {
        console.error("Seeding failed:", error.message);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
};

seedDatabase();
