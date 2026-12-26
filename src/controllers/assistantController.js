const { GoogleGenerativeAI } = require("@google/generative-ai");
const Product = require("../models/Product");

const chatWithAssistant = async (req, res) => {
    try {
        const { message } = req.body;

        if (!message || !message.trim()) {
            return res.status(400).json({
                success: false,
                message: "Please enter a message."
            });
        }

        if (!process.env.GEMINI_API_KEY) {
            return res.status(503).json({
                success: false,
                message: "AI assistant is not configured."
            });
        }

        const products = await Product.find({ isActive: true })
            .select("name price discount unit stock description")
            .limit(40)
            .lean();

        const catalogue = products.map(product => ({
            name: product.name,
            price: product.price,
            discount: product.discount,
            unit: product.unit,
            stock: product.stock,
            description: product.description
        }));

        const genAI = new GoogleGenerativeAI(
            process.env.GEMINI_API_KEY
        );

        const model = genAI.getGenerativeModel({
            model: "gemini-2.5-flash",
            systemInstruction: `
You are GreenBasket's friendly grocery shopping assistant.
Help customers with grocery questions, meal planning,
weekly shopping lists, quantities and product alternatives.

Use the supplied product catalogue when recommending products.
Never invent product availability or prices.
If a product is unavailable, suggest available alternatives.
Keep responses clear, helpful and concise.
Do not claim to place orders or process payments.
`
        });

        const result = await model.generateContent(
            `Available grocery catalogue:\n${JSON.stringify(catalogue)}\n\nCustomer question: ${message}`
        );

        res.status(200).json({
            success: true,
            reply: result.response.text()
        });

    } catch (error) {
        console.error("Gemini error:", error.message);

        res.status(500).json({
            success: false,
            message: "The grocery assistant is temporarily unavailable."
        });
    }
};

module.exports = { chatWithAssistant };
