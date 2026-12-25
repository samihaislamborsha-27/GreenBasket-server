const Store = require("../models/Store");

const createStore = async (req, res) => {
    try {
        if (req.user.role !== "storeManager") {
            return res.status(403).json({ success: false, message: "Only store managers can create stores." });
        }

        const existingStore = await Store.findOne({ manager: req.user._id });

        if (existingStore) {
            return res.status(409).json({ success: false, message: "You already have a registered store." });
        }

        const { name, description, address, phone, logo } = req.body;

        if (!name || !address || !phone) {
            return res.status(400).json({ success: false, message: "Store name, address and phone are required." });
        }

        const store = await Store.create({
            name,
            description,
            address,
            phone,
            logo,
            manager: req.user._id,
            status: "pending"
        });

        res.status(201).json({ success: true, message: "Store submitted for admin approval.", store });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

const getActiveStores = async (req, res) => {
    try {
        const stores = await Store.find({ status: "active", isActive: true })
            .populate("manager", "name email")
            .sort({ createdAt: -1 });

        res.status(200).json({ success: true, count: stores.length, stores });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

const getAllStores = async (req, res) => {
    try {
        const stores = await Store.find()
            .populate("manager", "name email")
            .sort({ createdAt: -1 });

        res.status(200).json({ success: true, count: stores.length, stores });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

const updateStoreStatus = async (req, res) => {
    try {
        const { status } = req.body;

        if (!["active", "rejected", "pending"].includes(status)) {
            return res.status(400).json({ success: false, message: "Invalid store status." });
        }

        const store = await Store.findByIdAndUpdate(
            req.params.id,
            { status, isActive: status === "active" },
            { new: true, runValidators: true }
        );

        if (!store) {
            return res.status(404).json({ success: false, message: "Store not found." });
        }

        res.status(200).json({ success: true, message: "Store status updated.", store });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

module.exports = { createStore, getActiveStores, getAllStores, updateStoreStatus };
