module.exports = async (req, res) => {
  if (req.method !== "GET") {
    return res.status(405).json({
      error: "Method not allowed",
    });
  }

  try {
    const { id } = req.query;
    const apiKey = process.env.AGNES_API_KEY;

    if (!id) {
      return res.status(400).json({
        error: "Video ID is required.",
      });
    }

    if (!apiKey) {
      return res.status(500).json({
        error: "Agnes API key is missing.",
      });
    }

    const url =
      `https://apihub.agnes-ai.com/agnesapi?video_id=${encodeURIComponent(id)}&model_name=agnes-video-2.5-flash`;

    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    });

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: data.error?.message || data.message || "Status check failed.",
      });
    }

    return res.status(200).json(data);
  } catch (error) {
    console.error("Video Status Error:", error);

    return res.status(500).json({
      error: "Could not check video status.",
    });
  }
};