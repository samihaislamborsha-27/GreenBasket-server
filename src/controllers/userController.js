const getCurrentUser = async (req, res) => {
    try {
        res.status(200).json({
            success: true,
            message: "User profile retrieved successfully.",
            user: req.user
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Could not retrieve user profile."
        });
    }
};

module.exports = { getCurrentUser };
