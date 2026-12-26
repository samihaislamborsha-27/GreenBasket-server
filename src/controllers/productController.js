const mongoose = require("mongoose");
const Product = require("../models/Product");
const Store = require("../models/Store");
const Category = require("../models/Category");

const getProducts = async (req, res) => {
    try {
        const {
            search, category, store, minPrice, maxPrice,
            page = 1, limit = 12, sort = "newest"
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
            return res.status(404).json({ success: false, message: "Store not found." });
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

        const { name, description, category, price, unit, discount, stock } = req.body;

        if (!name || !description || !category || price === undefined || !unit) {
            return res.status(400).json({
                success: false,
                message: "Name, description, category, price and unit are required."
            });
        }

        if (!mongoose.isValidObjectId(category)) {
            return res.status(400).json({ success: false, message: "Invalid category ID." });
        }

        const categoryExists = await Category.findById(category);

        if (!categoryExists || !categoryExists.isActive) {
            return res.status(400).json({
                success: false,
                message: "Please select an active category."
            });
        }

        const images = req.files
            ? req.files.map(file => `/uploads/${file.filename}`)
            : [];

        const product = await Product.create({
            name,
            description,
            store: store._id,
            category,
            images,
            price: Number(price),
            unit,
            discount: Number(discount) || 0,
            stock: Number(stock) || 0
        });

        const populatedProduct = await Product.findById(product._id)
            .populate("category", "name")
            .populate("store", "name");

        res.status(201).json({
            success: true,
            message: "Product created successfully.",
            product: populatedProduct
        });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
};

const updateProduct = async (req, res) => {
    try {
        const store = await Store.findOne({
            manager: req.user._id,
            status: "active",
            isActive: true
        });

        if (!store) {
            return res.status(403).json({ success: false, message: "Active store not found." });
        }

        const product = await Product.findOne({
            _id: req.params.id,
            store: store._id
        });

        if (!product) {
            return res.status(404).json({
                success: false,
                message: "Product not found in your store."
            });
        }

        const allowedFields = [
            "name", "description", "category",
            "price", "unit", "discount", "stock"
        ];

        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                product[field] = req.body[field];
            }
        }

        if (req.body.category !== undefined) {
            if (!mongoose.isValidObjectId(req.body.category)) {
                return res.status(400).json({ success: false, message: "Invalid category ID." });
            }

            const categoryExists = await Category.findById(req.body.category);

            if (!categoryExists || !categoryExists.isActive) {
                return res.status(400).json({ success: false, message: "Invalid category." });
            }
        }

        if (req.body.price !== undefined) product.price = Number(req.body.price);
        if (req.body.discount !== undefined) product.discount = Number(req.body.discount);
        if (req.body.stock !== undefined) product.stock = Number(req.body.stock);

        if (req.files?.length) {
            product.images = req.files.map(file => `/uploads/${file.filename}`);
        }

        await product.save();

        const updatedProduct = await Product.findById(product._id)
            .populate("category", "name")
            .populate("store", "name");

        res.status(200).json({
            success: true,
            message: "Product updated successfully.",
            product: updatedProduct
        });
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
            { returnDocument: "after" }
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
