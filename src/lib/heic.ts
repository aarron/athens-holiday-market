import "server-only";

/**
 * iPhone photos often arrive as HEIC, which browsers (outside Safari) can't
 * display. Convert them to JPEG on upload. sharp's prebuilt libvips can't
 * decode HEVC-coded HEIC, so heic-convert (libheif in wasm) decodes and sharp
 * then applies orientation and caps the size.
 */
export function isHeic(file: { type: string; name: string }) {
  return /^image\/hei[cf](-sequence)?$/i.test(file.type) || /\.hei[cf]$/i.test(file.name);
}

export async function heicToJpeg(input: ArrayBuffer): Promise<Buffer> {
  const { default: convert } = await import("heic-convert");
  const { default: sharp } = await import("sharp");
  const jpeg = await convert({ buffer: Buffer.from(input), format: "JPEG", quality: 0.9 });
  return sharp(Buffer.from(jpeg))
    .rotate()
    .resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 85 })
    .toBuffer();
}
