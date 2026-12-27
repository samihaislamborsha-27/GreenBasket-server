const { GoogleGenerativeAI } = require("@google/generative-ai");
const Product = require("../models/Product");

const chatWithAssistant = async (req, res) => {
    try {
        const message = req.body.message;

        if (typeof message !== "string" || !message.trim()) {
            return res.status(400).json({
                success: false,
                message: "Please enter a grocery-related question."
            });
        }

        if (message.length > 1000) {
            return res.status(400).json({
                success: false,
                message: "Your message is too long. Please keep it under 1000 characters."
            });
        }

        if (!process.env.GEMINI_API_KEY) {
            return res.status(503).json({
                success: false,
                message: "AI assistant is not configured. Please try again later."
            });
        }

        const products = await Product.find({
            isActive: true,
            stock: { $gt: 0 }
        })
            .select("name price discount unit stock description")
            .limit(60)
            .lean();

        const catalogue = products.map(product => ({
            name: product.name,
            price: product.price,
            discount: product.discount,
            unit: product.unit,
            availableStock: product.stock,
            description: product.description
        }));

        const genAI = new GoogleGenerativeAI(
            process.env.GEMINI_API_KEY
        );

        const model = genAI.getGenerativeModel({
            model: "gemini-2.5-flash",
            systemInstruction: `
You are GreenBasket AI, a friendly and knowledgeable grocery shopping assistant.

Your responsibilities:
1. Answer grocery, food storage, nutrition basics and cooking questions.
2. Recommend products using the supplied GreenBasket product catalogue.
3. Suggest alternatives when a requested product is unavailable.
4. Create practical weekly grocery shopping lists.
5. Recommend groceries based on meals, budgets and customer requirements.
6. Explain product units and quantities clearly.
7. Help customers understand approximate quantities for recipes and families.

IMPORTANT RULES:
- Recommend only products present in the supplied catalogue.
- Never invent product names, prices, discounts or stock availability.
- Only recommend products marked as available in the catalogue.
- Mention the actual listed unit and price when recommending a product.
- If a requested product is unavailable, suggest relevant available alternatives.
- If no suitable catalogue product exists, say so honestly.
- Do not claim to place orders, process payments or access customer accounts.
- Do not provide medical diagnoses or promise health benefits.
- Be polite, practical, concise and easy to understand.
- Use clear bullet points for shopping lists and product suggestions.
`
        });

        const result = await model.generateContent(
            `GREENBASKET AVAILABLE PRODUCT CATALOGUE:\n${JSON.stringify(catalogue)}\n\nCUSTOMER MESSAGE:\n${message.trim()}`
        );

        return res.status(200).json({
            success: true,
            reply: result.response.text()
        });

    } catch (error) {
        console.error("Gemini assistant error:", error.message);

        if (
            error.status === 429 ||
            error.message?.includes("429") ||
            error.message?.toLowerCase().includes("quota")
        ) {
            return res.status(429).json({
                success: false,
                message: "Our AI assistant has reached its current usage limit. Please try again later."
            });
        }

        return res.status(500).json({
            success: false,
            message: "The grocery assistant is temporarily unavailable. Please try again."
        });
    }
};

module.exports = { chatWithAssistant };
