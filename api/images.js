
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed.",
    });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);

  try {
    const { prompt } = req.body || {};

    if (
      typeof prompt !== "string" ||
      !prompt.trim()
    ) {
      return res.status(400).json({
        error: "Please enter an image prompt.",
      });
    }

    const cleanPrompt = prompt.trim();

    if (cleanPrompt.length > 1000) {
      return res.status(400).json({
        error: "Your prompt is too long. Please keep it under 1000 characters.",
      });
    }

    const negativePrompt =
      "nsfw, nudity, sexual content, explicit content, pornography, exposed body, inappropriate content";

    const response = await fetch(
      "https://aihorde.net/api/v2/generate/async",
      {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          apikey: "0000000000",
          "Client-Agent": "NEXORA-AI:1.0",
        },
        body: JSON.stringify({
          prompt: `${cleanPrompt} ### ${negativePrompt}`,
          params: {
            width: 512,
            height: 512,
            steps: 25,
            cfg_scale: 7,
            n: 1,
            sampler_name: "k_euler_a",
            karras: true,
            denoising_strength: 1,
          },
          models: ["stable_diffusion"],
          nsfw: false,
          censor_nsfw: true,
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error:
          data.message ||
          "The image service could not accept your request. Please try again.",
      });
    }

    if (!data.id) {
      throw new Error(
        "The image service did not return a request ID."
      );
    }

    return res.status(200).json({
      id: data.id,
    });

  } catch (error) {
    console.error("AI Horde Error:", error);

    return res.status(
      error.name === "AbortError" ? 504 : 500
    ).json({
      error:
        error.name === "AbortError"
          ? "The image service took too long to respond. Please try again."
          : "Image generation failed. Please try again.",
    });

  } finally {
    clearTimeout(timeout);
  }
}

