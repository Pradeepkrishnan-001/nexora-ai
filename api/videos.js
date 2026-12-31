
module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed",
    });
  }

  try {
    const apiKey = process.env.AGNES_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "Agnes API key is missing.",
      });
    }

    const { prompt, imageData } = req.body || {};

    if (!prompt || !prompt.trim()) {
      return res.status(400).json({
        error: "Please enter a video prompt.",
      });
    }

    if (
      imageData &&
      !/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(imageData)
    ) {
      return res.status(400).json({
        error: "Please select a valid image.",
      });
    }

   const requestBody = {
  model: "agnes-video-2.5-flash",
  prompt: prompt.trim(),
  mode: imageData ? "keyframe" : "text",
  seconds: "5",
  size: "720P",
};

if (!imageData) {
  requestBody.aspect_ratio = "16:9";
}

if (imageData) {
  requestBody.first_frame = imageData;
}

    if (imageData) {
      requestBody.first_frame = imageData;
    }

    const response = await fetch(
      "https://apihub.agnes-ai.com/v1/videos",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
      }
    );

    const responseText = await response.text();

    let data;

    try {
      data = JSON.parse(responseText);
    } catch {
      data = { message: responseText };
    }

    if (!response.ok) {
      const errorMessage =
        typeof data.error === "string"
          ? data.error
          : data.error?.message ||
            data.message ||
            "Video generation failed.";

      const isQueueFull =
        /queue.*full|queue.*busy|too many requests/i.test(errorMessage);

      console.error("Agnes API Error:", {
        status: response.status,
        message: errorMessage,
      });

      return res.status(isQueueFull ? 503 : response.status).json({
        error: isQueueFull
          ? "The video generation queue is currently full. Please try again later."
          : errorMessage,
        retryable: isQueueFull || response.status === 429,
        providerStatus: response.status,
      });
    }

    return res.status(200).json(data);

  } catch (error) {
    console.error("Video API Error:", error);

    return res.status(500).json({
      error: "Something went wrong while creating the video.",
    });
  }
};
