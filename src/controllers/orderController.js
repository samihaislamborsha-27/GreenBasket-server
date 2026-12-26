const mongoose = require("mongoose");
const Order = require("../models/Order");
const Product = require("../models/Product");

const DELIVERY_CHARGE = 60;
const FREE_DELIVERY_LIMIT = 1000;

// Create a new customer order
const createOrder = async (req, res) => {
    const session = await mongoose.startSession();

    try {
        const { items, deliveryAddress, paymentMethod } = req.body;

        if (!Array.isArray(items) || items.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Your cart is empty."
            });
        }

        if (!deliveryAddress?.trim()) {
            return res.status(400).json({
                success: false,
                message: "Delivery address is required."
            });
        }

        if (paymentMethod !== "cod") {
            return res.status(400).json({
                success: false,
                message: "Currently, only Cash on Delivery is available."
            });
        }

        // Validate and combine duplicate product entries
        const quantities = new Map();

        for (const item of items) {
            if (
                !mongoose.isValidObjectId(item.product) ||
                !Number.isInteger(Number(item.quantity)) ||
                Number(item.quantity) < 1 ||
                Number(item.quantity) > 100
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid product or quantity."
                });
            }

            const id = item.product.toString();
            quantities.set(id, (quantities.get(id) || 0) + Number(item.quantity));
        }

        let createdOrder;

        await session.withTransaction(async () => {
            let subtotal = 0;
            let discount = 0;
            const orderItems = [];

            for (const [productId, quantity] of quantities) {
                const product = await Product.findOne({
                    _id: productId,
                    isActive: true
                }).session(session);

                if (!product) {
                    throw new Error("A product in your cart is unavailable.");
                }

                if (product.stock < quantity) {
                    throw new Error(`Insufficient stock for ${product.name}. Available: ${product.stock}.`);
                }

                const price = Number(product.price);
                const discountAmount = price * (Number(product.discount || 0) / 100);

                subtotal += price * quantity;
                discount += discountAmount * quantity;

                const stockUpdate = await Product.updateOne(
                    {
                        _id: product._id,
                        isActive: true,
                        stock: { $gte: quantity }
                    },
                    {
                        $inc: { stock: -quantity }
                    },
                    { session }
                );

                if (stockUpdate.modifiedCount !== 1) {
                    throw new Error(`Stock changed for ${product.name}. Please try again.`);
                }

                orderItems.push({
                    product: product._id,
                    quantity,
                    price
                });
            }

            subtotal = Number(subtotal.toFixed(2));
            discount = Number(discount.toFixed(2));

            const payable = Number((subtotal - discount).toFixed(2));
            const deliveryCharge = payable >= FREE_DELIVERY_LIMIT ? 0 : DELIVERY_CHARGE;
            const totalAmount = Number((payable + deliveryCharge).toFixed(2));

            const orders = await Order.create(
                [{
                    customer: req.user._id,
                    items: orderItems,
                    deliveryAddress: deliveryAddress.trim(),
                    subtotal,
                    discount,
                    deliveryCharge,
                    totalAmount,
                    paymentMethod: "cod",
                    paymentStatus: "pending",
                    orderStatus: "pending"
                }],
                { session }
            );

            createdOrder = orders[0];
        });

        const populatedOrder = await Order.findById(createdOrder._id)
            .populate("items.product", "name images unit")
            .session(session);

        return res.status(201).json({
            success: true,
            message: "Order placed successfully.",
            order: populatedOrder
        });

    } catch (error) {
        console.error("Create order error:", error.message);

        return res.status(400).json({
            success: false,
            message: error.message || "Could not place your order."
        });
    } finally {
        await session.endSession();
    }
};

// Get logged-in customer's orders
const getMyOrders = async (req, res) => {
    try {
        const orders = await Order.find({
            customer: req.user._id
        })
            .populate("items.product", "name images unit")
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: orders.length,
            orders
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Could not retrieve your orders."
        });
    }
};

// Get one customer's order
const getOrderById = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid order ID."
            });
        }

        const order = await Order.findOne({
            _id: req.params.id,
            customer: req.user._id
        }).populate("items.product", "name images unit");

        if (!order) {
            return res.status(404).json({
                success: false,
                message: "Order not found."
            });
        }

        res.status(200).json({ success: true, order });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Could not retrieve order."
        });
    }
};

// Cancel a pending order and restore stock
const cancelOrder = async (req, res) => {
    const session = await mongoose.startSession();

    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid order ID."
            });
        }

        let cancelledOrder;

        await session.withTransaction(async () => {
            const order = await Order.findOne({
                _id: req.params.id,
                customer: req.user._id,
                orderStatus: "pending"
            }).session(session);

            if (!order) {
                throw new Error("Order not found or can no longer be cancelled.");
            }

            for (const item of order.items) {
                await Product.updateOne(
                    { _id: item.product },
                    { $inc: { stock: item.quantity } },
                    { session }
                );
            }

            order.orderStatus = "cancelled";
            await order.save({ session });

            cancelledOrder = order;
        });

        res.status(200).json({
            success: true,
            message: "Order cancelled successfully.",
            order: cancelledOrder
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            message: error.message
        });
    } finally {
        await session.endSession();
    }
};

module.exports = {
    createOrder,
    getMyOrders,
    getOrderById,
    cancelOrder
};
