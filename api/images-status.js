export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({
      error: "Method not allowed.",
    });
  }

  const { id } = req.query;

  if (!id || !/^[a-zA-Z0-9-]+$/.test(id)) {
    return res.status(400).json({
      error: "Invalid image request ID.",
    });
  }

  try {
    const checkResponse = await fetch(
      `https://aihorde.net/api/v2/generate/check/${id}`
    );

    const check = await checkResponse.json();

    if (!checkResponse.ok) {
      throw new Error(
        check.message || "Could not check image status."
      );
    }

    if (check.faulted) {
      return res.status(200).json({
        status: "failed",
        error: "Image generation failed. Please try another prompt.",
      });
    }

    if (!check.done) {
      return res.status(200).json({
        status: "pending",
        waiting: check.waiting || 0,
        finished: check.finished || 0,
      });
    }

    const resultResponse = await fetch(
      `https://aihorde.net/api/v2/generate/status/${id}`
    );

    const result = await resultResponse.json();

    if (!resultResponse.ok) {
      throw new Error("Could not retrieve the generated image.");
    }

    const image = result.generations?.[0]?.img;

    if (!image) {
      return res.status(200).json({
        status: "failed",
        error: "No image was returned. Please try again.",
      });
    }

    return res.status(200).json({
      status: "complete",
      image,
    });
  } catch (error) {
    console.error("Image Status Error:", error);

    return res.status(502).json({
      status: "failed",
      error: error.message || "Could not retrieve the generated image.",
    });
  }
}