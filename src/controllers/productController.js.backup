const mongoose = require("mongoose");
const Product = require("../models/Product");
const Store = require("../models/Store");

const getProducts = async (req, res) => {
    try {
        const {
            search,
            category,
            store,
            minPrice,
            maxPrice,
            page = 1,
            limit = 12,
            sort = "newest"
        } = req.query;

        const currentPage = Math.max(1, Number(page) || 1);
        const pageLimit = Math.min(50, Math.max(1, Number(limit) || 12));

        const filter = { isActive: true };

        if (search?.trim()) {
            const safeSearch = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            filter.name = { $regex: safeSearch, $options: "i" };
        }

        if (category) {
            if (!mongoose.isValidObjectId(category)) {
                return res.status(400).json({ success: false, message: "Invalid category ID." });
            }
            filter.category = category;
        }

        if (store) {
            if (!mongoose.isValidObjectId(store)) {
                return res.status(400).json({ success: false, message: "Invalid store ID." });
            }
            filter.store = store;
        }

        if (minPrice !== undefined || maxPrice !== undefined) {
            filter.price = {};
            if (minPrice !== undefined && Number.isFinite(Number(minPrice))) {
                filter.price.$gte = Number(minPrice);
            }
            if (maxPrice !== undefined && Number.isFinite(Number(maxPrice))) {
                filter.price.$lte = Number(maxPrice);
            }
        }

        const sortOptions = {
            newest: { createdAt: -1 },
            oldest: { createdAt: 1 },
            price_low: { price: 1 },
            price_high: { price: -1 },
            name: { name: 1 }
        };

        const [products, total] = await Promise.all([
            Product.find(filter)
                .populate("category", "name")
                .populate("store", "name")
                .sort(sortOptions[sort] || sortOptions.newest)
                .skip((currentPage - 1) * pageLimit)
                .limit(pageLimit),
            Product.countDocuments(filter)
        ]);

        res.status(200).json({
            success: true,
            count: products.length,
            total,
            page: currentPage,
            totalPages: Math.ceil(total / pageLimit),
            products
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

const getProductById = async (req, res) => {
    try {
        const product = await Product.findOne({
            _id: req.params.id,
            isActive: true
        })
            .populate("category", "name description")
            .populate("store", "name address phone");

        if (!product) {
            return res.status(404).json({ success: false, message: "Product not found." });
        }

        res.status(200).json({ success: true, product });
    } catch (error) {
        res.status(400).json({ success: false, message: "Invalid product ID." });
    }
};

const getManagerProducts = async (req, res) => {
    try {
        const store = await Store.findOne({ manager: req.user._id });

        if (!store) {
            return res.status(404).json({ success: false, message: "You do not have a registered store." });
        }

        const products = await Product.find({ store: store._id })
            .populate("category", "name")
            .sort({ createdAt: -1 });

        res.status(200).json({ success: true, count: products.length, products });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

const createProduct = async (req, res) => {
    try {
        const store = await Store.findOne({
            manager: req.user._id,
            status: "active",
            isActive: true
        });

        if (!store) {
            return res.status(403).json({
                success: false,
                message: "You need an approved active store to add products."
            });
        }

        const {
            name, description, category, images,
            price, unit, discount, stock
        } = req.body;

        if (!name || !category || price === undefined || !unit) {
            return res.status(400).json({
                success: false,
                message: "Name, category, price and unit are required."
            });
        }

        if (!mongoose.isValidObjectId(category)) {
            return res.status(400).json({ success: false, message: "Invalid category ID." });
        }

        const product = await Product.create({
            name,
            description,
            category,
            images: images || [],
            price,
            unit,
            discount: discount || 0,
            stock: stock || 0,
            store: store._id
        });

        res.status(201).json({
            success: true,
            message: "Product created successfully.",
            product
        });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
};

const updateProduct = async (req, res) => {
    try {
        const store = await Store.findOne({ manager: req.user._id });

        if (!store) {
            return res.status(404).json({ success: false, message: "Store not found." });
        }

        const allowedFields = [
            "name", "description", "category", "images",
            "price", "unit", "discount", "stock", "isActive"
        ];

        const updates = {};
        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                updates[field] = req.body[field];
            }
        }

        if (updates.category && !mongoose.isValidObjectId(updates.category)) {
            return res.status(400).json({ success: false, message: "Invalid category ID." });
        }

        const product = await Product.findOneAndUpdate(
            { _id: req.params.id, store: store._id },
            updates,
            { new: true, runValidators: true }
        );

        if (!product) {
            return res.status(404).json({
                success: false,
                message: "Product not found in your store."
            });
        }

        res.status(200).json({ success: true, message: "Product updated.", product });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
};

const deleteProduct = async (req, res) => {
    try {
        const store = await Store.findOne({ manager: req.user._id });

        if (!store) {
            return res.status(404).json({ success: false, message: "Store not found." });
        }

        const product = await Product.findOneAndUpdate(
            { _id: req.params.id, store: store._id },
            { isActive: false },
            { new: true }
        );

        if (!product) {
            return res.status(404).json({
                success: false,
                message: "Product not found in your store."
            });
        }

        res.status(200).json({ success: true, message: "Product deactivated." });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
};

module.exports = {
    getProducts,
    getProductById,
    getManagerProducts,
    createProduct,
    updateProduct,
    deleteProduct
};
