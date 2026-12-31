const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/avif",
]);

function isAllowedRemoteUrl(value) {
  try {
    const url = new URL(value);

    if (url.protocol !== "https:") return false;
    if (url.username || url.password) return false;
    if (url.port && url.port !== "443") return false;

    const hostname = url.hostname.toLowerCase();

    // Reject local hostnames and IP-literal destinations.
    if (
      hostname === "localhost" ||
      hostname.endsWith(".localhost") ||
      hostname.endsWith(".local") ||
      hostname.endsWith(".internal") ||
      /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname) ||
      hostname.includes(":")
    ) {
      return false;
    }

    return true;
  } catch {
    return false;
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const imageUrl = req.body?.imageUrl;

  if (
    typeof imageUrl !== "string" ||
    imageUrl.length > 4096 ||
    !isAllowedRemoteUrl(imageUrl)
  ) {
    return res.status(400).json({
      error: "Invalid or unsupported image URL.",
    });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);

  try {
    let currentUrl = imageUrl;
    let imageResponse = null;

    // Follow a small number of redirects manually and validate every target.
    for (let redirectCount = 0; redirectCount <= 3; redirectCount += 1) {
      if (!isAllowedRemoteUrl(currentUrl)) {
        throw new Error("The image server returned an unsupported redirect.");
      }

      imageResponse = await fetch(currentUrl, {
        method: "GET",
        signal: controller.signal,
        redirect: "manual",
        headers: {
          Accept: "image/avif,image/webp,image/png,image/jpeg,image/gif",
          "User-Agent": "NEXORA-AI-Image-Downloader/1.0",
        },
      });

      if (
        imageResponse.status >= 300 &&
        imageResponse.status < 400
      ) {
        const location = imageResponse.headers.get("location");

        if (!location || redirectCount === 3) {
          throw new Error("The image server redirected too many times.");
        }

        currentUrl = new URL(location, currentUrl).toString();
        continue;
      }

      break;
    }

    if (!imageResponse || !imageResponse.ok) {
      throw new Error("The image server could not provide this image.");
    }

    const contentType = (
      imageResponse.headers.get("content-type") || ""
    )
      .split(";")[0]
      .trim()
      .toLowerCase();

    if (!ALLOWED_IMAGE_TYPES.has(contentType)) {
      throw new Error("The image server did not return a supported image.");
    }

    const contentLength = Number(
      imageResponse.headers.get("content-length") || 0
    );

    if (contentLength > MAX_IMAGE_BYTES) {
      throw new Error("The image is too large to download.");
    }

    const imageBuffer = Buffer.from(
      await imageResponse.arrayBuffer()
    );

    if (!imageBuffer.length || imageBuffer.length > MAX_IMAGE_BYTES) {
      throw new Error("The image is empty or too large to download.");
    }

    const extensionByType = {
      "image/png": "png",
      "image/jpeg": "jpg",
      "image/webp": "webp",
      "image/gif": "gif",
      "image/avif": "avif",
    };

    res.setHeader("Content-Type", contentType);
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="nexora-image.${extensionByType[contentType]}"`
    );
    res.setHeader("Content-Length", String(imageBuffer.length));
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");

    return res.status(200).send(imageBuffer);
  } catch (error) {
    console.error("NEXORA image download API error:", error);

    return res.status(
      error.name === "AbortError" ? 504 : 502
    ).json({
      error:
        error.name === "AbortError"
          ? "The image server took too long. Please try again."
          : error.message || "Could not download the generated image.",
    });
  } finally {
    clearTimeout(timeout);
  }
}
