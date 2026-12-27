const fs = require("fs");
const path = require("path");

const getCurrentUser = async (req, res) => {
    return res.status(200).json({
        success: true,
        message: "User profile retrieved successfully.",
        user: req.user
    });
};

const updateProfile = async (req, res) => {
    try {
        const user = req.user;

        if (req.body.name !== undefined) {
            const name = req.body.name.trim();

            if (!name) {
                return res.status(400).json({
                    success: false,
                    message: "Name cannot be empty."
                });
            }

            user.name = name;
        }

        if (req.body.phone !== undefined) {
            user.phone = req.body.phone.trim();
        }

        let oldAvatar = user.avatar;

        if (req.file) {
            user.avatar = `/uploads/${req.file.filename}`;
        } else if (req.body.removeAvatar === "true") {
            user.avatar = "";
        }

        await user.save();

        if (oldAvatar && oldAvatar !== user.avatar && oldAvatar.startsWith("/uploads/")) {
            const oldFile = path.join(
                __dirname,
                "../../uploads",
                path.basename(oldAvatar)
            );

            fs.unlink(oldFile, (error) => {
                if (error && error.code !== "ENOENT") {
                    console.error("Could not delete old profile image:", error.message);
                }
            });
        }

        return res.status(200).json({
            success: true,
            message: "Profile updated successfully.",
            user: {
                id: user._id,
                _id: user._id,
                name: user.name,
                email: user.email,
                phone: user.phone,
                avatar: user.avatar,
                role: user.role
            }
        });
    } catch (error) {
        console.error("Profile update error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Could not update your profile."
        });
    }
};

module.exports = { getCurrentUser, updateProfile };
