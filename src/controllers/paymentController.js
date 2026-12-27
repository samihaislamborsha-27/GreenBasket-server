const mongoose = require("mongoose");
const SSLCommerzPayment = require("sslcommerz-lts");
const Order = require("../models/Order");
const Product = require("../models/Product");

const DELIVERY_CHARGE = 60;
const FREE_DELIVERY_LIMIT = 1000;

const getGateway = () => {
    const storeId = process.env.SSLCOMMERZ_STORE_ID;
    const storePassword = process.env.SSLCOMMERZ_STORE_PASSWORD;

    if (!storeId || !storePassword) {
        throw new Error("SSLCommerz credentials are missing.");
    }

    const isLive = String(process.env.SSLCOMMERZ_IS_LIVE).toLowerCase() === "true";

    return new SSLCommerzPayment(storeId, storePassword, isLive);
};

const getFrontendUrl = () =>
    (process.env.CLIENT_URL || "http://localhost:3000").replace(/\/$/, "");

const restoreOrderStock = async (orderId, paymentStatus) => {
    const session = await mongoose.startSession();

    try {
        await session.withTransaction(async () => {
            const order = await Order.findOne({
                _id: orderId,
                paymentMethod: "sslcommerz",
                paymentStatus: "pending",
                orderStatus: "pending"
            }).session(session);

            if (!order) return;

            for (const item of order.items) {
                await Product.updateOne(
                    { _id: item.product },
                    { $inc: { stock: item.quantity } },
                    { session }
                );
            }

            order.paymentStatus = paymentStatus;
            order.orderStatus = "cancelled";
            await order.save({ session });
        });
    } finally {
        await session.endSession();
    }
};

const initiateSSLCommerz = async (req, res) => {
    const session = await mongoose.startSession();
    let createdOrder;

    try {
        const { items, deliveryAddress } = req.body;

        if (!Array.isArray(items) || items.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Your cart is empty."
            });
        }

        if (!deliveryAddress || deliveryAddress.trim().length < 10) {
            return res.status(400).json({
                success: false,
                message: "A complete delivery address is required."
            });
        }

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
                    throw new Error(`Insufficient stock for ${product.name}.`);
                }

                const price = Number(product.price);
                const discountAmount = price * (Number(product.discount || 0) / 100);

                subtotal += price * quantity;
                discount += discountAmount * quantity;

                const updated = await Product.updateOne(
                    {
                        _id: product._id,
                        isActive: true,
                        stock: { $gte: quantity }
                    },
                    { $inc: { stock: -quantity } },
                    { session }
                );

                if (updated.modifiedCount !== 1) {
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

            const orders = await Order.create([{
                customer: req.user._id,
                items: orderItems,
                deliveryAddress: deliveryAddress.trim(),
                subtotal,
                discount,
                deliveryCharge,
                totalAmount,
                paymentMethod: "sslcommerz",
                paymentStatus: "pending",
                orderStatus: "pending"
            }], { session });

            createdOrder = orders[0];
        });

        const baseUrl = (process.env.SERVER_URL || "").replace(/\/$/, "");

        if (!baseUrl) {
            throw new Error("SERVER_URL is missing from server configuration.");
        }

        const customerName = req.user.name || "GreenBasket Customer";
        const customerEmail = req.user.email || "customer@example.com";
        const addressParts = deliveryAddress.trim().split("|");
        const phoneMatch = deliveryAddress.match(/Phone:\s*([0-9]+)/i);
        const phone = phoneMatch ? phoneMatch[1] : "01700000000";
        const cleanAddress = addressParts[0].trim().slice(0, 200);

        const gatewayData = {
            total_amount: createdOrder.totalAmount,
            currency: "BDT",
            tran_id: createdOrder._id.toString(),
            success_url: `${baseUrl}/api/payments/sslcommerz/success`,
            fail_url: `${baseUrl}/api/payments/sslcommerz/fail`,
            cancel_url: `${baseUrl}/api/payments/sslcommerz/cancel`,
            ipn_url: `${baseUrl}/api/payments/sslcommerz/ipn`,
            shipping_method: "Courier",
            product_name: "GreenBasket Grocery Order",
            product_category: "Grocery",
            product_profile: "general",
            cus_name: customerName,
            cus_email: customerEmail,
            cus_add1: cleanAddress || "Bangladesh",
            cus_city: "Dhaka",
            cus_postcode: "1000",
            cus_country: "Bangladesh",
            cus_phone: phone,
            ship_name: customerName,
            ship_add1: cleanAddress || "Bangladesh",
            ship_city: "Dhaka",
            ship_postcode: "1000",
            ship_country: "Bangladesh"
        };

        const gateway = getGateway();
        const response = await gateway.init(gatewayData);

        if (!response || !response.GatewayPageURL) {
            throw new Error("SSLCommerz could not initialize the payment session.");
        }

        return res.status(200).json({
            success: true,
            message: "Payment session initialized.",
            gatewayUrl: response.GatewayPageURL,
            orderId: createdOrder._id
        });

    } catch (error) {
        console.error("SSLCommerz initialization error:", error.message);

        if (createdOrder) {
            await restoreOrderStock(createdOrder._id, "failed");
        }

        return res.status(400).json({
            success: false,
            message: error.message || "Could not initialize online payment."
        });
    } finally {
        await session.endSession();
    }
};

const success = async (req, res) => {
    try {
        const { val_id, tran_id, amount, currency } = req.body;

        if (!val_id || !tran_id || !mongoose.isValidObjectId(tran_id)) {
            return res.redirect(`${getFrontendUrl()}/payment-result?status=failed`);
        }

        const order = await Order.findOne({
            _id: tran_id,
            paymentMethod: "sslcommerz"
        });

        if (!order) {
            return res.redirect(`${getFrontendUrl()}/payment-result?status=failed`);
        }

        if (order.paymentStatus === "paid") {
            return res.redirect(
                `${getFrontendUrl()}/payment-result?status=success&orderId=${order._id}`
            );
        }

        const validation = await getGateway().validate({ val_id });

        const valid =
            validation &&
            ["VALID", "VALIDATED"].includes(String(validation.status).toUpperCase()) &&
            String(validation.tran_id) === order._id.toString() &&
            Number(validation.amount).toFixed(2) === Number(order.totalAmount).toFixed(2) &&
            String(validation.currency).toUpperCase() === "BDT" &&
            Number(amount).toFixed(2) === Number(order.totalAmount).toFixed(2) &&
            String(currency).toUpperCase() === "BDT";

        if (!valid) {
            await restoreOrderStock(order._id, "failed");
            return res.redirect(
                `${getFrontendUrl()}/payment-result?status=failed&orderId=${order._id}`
            );
        }

        const updated = await Order.findOneAndUpdate(
            {
                _id: order._id,
                paymentStatus: "pending",
                orderStatus: "pending"
            },
            {
                $set: {
                    paymentStatus: "paid",
                    orderStatus: "confirmed",
                    gatewayTransactionId: val_id
                }
            },
            { new: true }
        );

        if (!updated) {
            const latest = await Order.findById(order._id);

            if (latest?.paymentStatus !== "paid") {
                return res.redirect(
                    `${getFrontendUrl()}/payment-result?status=failed&orderId=${order._id}`
                );
            }
        }

        return res.redirect(
            `${getFrontendUrl()}/payment-result?status=success&orderId=${order._id}`
        );

    } catch (error) {
        console.error("SSLCommerz validation error:", error.message);
        return res.redirect(`${getFrontendUrl()}/payment-result?status=failed`);
    }
};

const fail = async (req, res) => {
    try {
        const orderId = req.body.tran_id;

        if (mongoose.isValidObjectId(orderId)) {
            await restoreOrderStock(orderId, "failed");
        }

        return res.redirect(
            `${getFrontendUrl()}/payment-result?status=failed&orderId=${orderId || ""}`
        );
    } catch (error) {
        console.error("SSLCommerz failure callback error:", error.message);
        return res.redirect(`${getFrontendUrl()}/payment-result?status=failed`);
    }
};

const cancel = async (req, res) => {
    try {
        const orderId = req.body.tran_id;

        if (mongoose.isValidObjectId(orderId)) {
            await restoreOrderStock(orderId, "failed");
        }

        return res.redirect(
            `${getFrontendUrl()}/payment-result?status=cancelled&orderId=${orderId || ""}`
        );
    } catch (error) {
        console.error("SSLCommerz cancellation callback error:", error.message);
        return res.redirect(`${getFrontendUrl()}/payment-result?status=cancelled`);
    }
};

const ipn = async (req, res) => {
    try {
        const { val_id, tran_id } = req.body;

        if (!val_id || !mongoose.isValidObjectId(tran_id)) {
            return res.status(400).send("Invalid notification.");
        }

        const order = await Order.findOne({
            _id: tran_id,
            paymentMethod: "sslcommerz"
        });

        if (!order) {
            return res.status(404).send("Order not found.");
        }

        if (order.paymentStatus === "paid") {
            return res.status(200).send("Already verified.");
        }

        const validation = await getGateway().validate({ val_id });

        const valid =
            validation &&
            ["VALID", "VALIDATED"].includes(String(validation.status).toUpperCase()) &&
            String(validation.tran_id) === order._id.toString() &&
            Number(validation.amount).toFixed(2) === Number(order.totalAmount).toFixed(2) &&
            String(validation.currency).toUpperCase() === "BDT";

        if (!valid) {
            return res.status(400).send("Payment validation failed.");
        }

        const updatedOrder = await Order.findOneAndUpdate(
            {
                _id: order._id,
                paymentStatus: "pending",
                orderStatus: "pending"
            },
            {
                $set: {
                    paymentStatus: "paid",
                    orderStatus: "confirmed",
                    gatewayTransactionId: val_id
                }
            },
            { new: true }
        );

        if (!updatedOrder) {
            const latestOrder = await Order.findById(order._id);

            if (latestOrder?.paymentStatus !== "paid") {
                return res.status(409).send("Order payment status could not be updated.");
            }
        }

        return res.status(200).send("Payment notification processed.");
    } catch (error) {
        console.error("SSLCommerz IPN error:", error.message);
        return res.status(500).send("Could not process notification.");
    }
};

module.exports = {
    initiateSSLCommerz,
    success,
    fail,
    cancel,
    ipn
};

