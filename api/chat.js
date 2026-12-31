

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed." });
  }

  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        error: "GEMINI_API_KEY is not configured.",
      });
    }

    const {
      message,
      history = [],
      imageData,
      imageMimeType,
    } = req.body || {};

    const userMessage =
      typeof message === "string" ? message.trim() : "";

    const hasImage =
      typeof imageData === "string" && imageData.length > 0;

    if (!userMessage && !hasImage) {
      return res.status(400).json({
        error: "Please enter a message or upload an image.",
      });
    }

    const contents = [];

    if (Array.isArray(history)) {
      const validHistory = history
        .filter(
          (item) =>
            item &&
            ["user", "assistant", "model"].includes(item.role) &&
            typeof item.content === "string" &&
            item.content.trim()
        )
        .slice(-30);

      for (const item of validHistory) {
        contents.push({
          role: item.role === "assistant" ? "model" : item.role,
          parts: [{ text: item.content.slice(0, 12000) }],
        });
      }
    }

    const currentParts = [];

    if (userMessage) {
      currentParts.push({ text: userMessage });
    } else {
      currentParts.push({
        text: "Please describe and analyze this image.",
      });
    }

    if (hasImage) {
      const allowedTypes = [
        "image/png",
        "image/jpeg",
        "image/webp",
      ];

      if (!allowedTypes.includes(imageMimeType)) {
        return res.status(400).json({
          error: "Please upload a PNG, JPG, JPEG, or WEBP image.",
        });
      }

      const match = imageData.match(
        /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/
      );

      if (!match || match[1] !== imageMimeType) {
        return res.status(400).json({
          error: "Invalid image format.",
        });
      }

      if (match[2].length > 4200000) {
        return res.status(413).json({
          error: "Image is too large. Please upload an image under 3 MB.",
        });
      }

      currentParts.push({
        inlineData: {
          mimeType: imageMimeType,
          data: match[2],
        },
      });
    }

    contents.push({
      role: "user",
      parts: currentParts,
    });

    const { GoogleGenAI } = await import("@google/genai/node");

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

    let response;

    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        response = await ai.models.generateContent({
          model: "gemini-3.5-flash-lite",
          contents,
        });

        break;
      } catch (error) {
        console.error(`Gemini attempt ${attempt} failed:`, error);

        if (attempt === 3) {
          throw error;
        }

        await new Promise((resolve) =>
          setTimeout(resolve, attempt * 1500)
        );
      }
    }

    const reply = response?.text?.trim();

    return res.status(200).json({
      reply:
        reply ||
        "I couldn't generate a response. Please try again.",
    });
  } catch (error) {
    console.error("Gemini API Error:", error);

    const status =
      error.status === 429
        ? 429
        : error.status === 503
        ? 503
        : 500;

    return res.status(status).json({
      error:
        status === 429
          ? "The AI service is busy. Please wait a moment and try again."
          : status === 503
          ? "The AI service is temporarily unavailable. Please try again."
          : "Unable to generate a response. Please try again.",
    });
  }
}