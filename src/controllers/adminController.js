const mongoose = require("mongoose");

const getAdminOverview = async (req, res) => {
    try {
        const counts = {};

        const modelNames = mongoose.modelNames();

        const countModel = async (possibleNames) => {
            const modelName = possibleNames.find((name) =>
                modelNames.includes(name)
            );

            if (!modelName) return 0;

            return mongoose.model(modelName).countDocuments();
        };

        const [
            users,
            products,
            stores,
            categories,
            orders
        ] = await Promise.all([
            countModel(["User"]),
            countModel(["Product"]),
            countModel(["Store"]),
            countModel(["Category"]),
            countModel(["Order"])
        ]);

        return res.status(200).json({
            success: true,
            overview: {
                users,
                products,
                stores,
                categories,
                orders
            }
        });
    } catch (error) {
        console.error("Admin overview error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to load admin dashboard."
        });
    }
};

module.exports = { getAdminOverview };
