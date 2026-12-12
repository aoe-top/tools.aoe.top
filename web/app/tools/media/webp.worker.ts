import encode from "@jsquash/webp/encode.js";

// Safari may silently encode PNG in response to a request for WebP.
self.onmessage = async ({
  data,
}: MessageEvent<{ image: ImageData; quality: number }>) => {
  try {
    const buffer = await encode(data.image, { quality: data.quality });
    self.postMessage(buffer, { transfer: [buffer] });
  } catch {
    self.postMessage(null);
  }
};
