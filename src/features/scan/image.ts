/**
 * Prepares a photo for OCR: crop to the label, scale to a size Tesseract reads well,
 * and convert to greyscale with the contrast stretched (dim photos become black text
 * on white). Tesseract does its own black-and-white conversion after that.
 */

/** A crop as fractions (0–1) of the photo's width and height. */
export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const WHOLE_PHOTO: CropRect = { x: 0, y: 0, width: 1, height: 1 };

/** Long side of the image given to OCR: detailed enough, and quick on a phone. */
const TARGET_LONG_SIDE = 2000;
/** Small crops are enlarged at most this much; more only blurs. */
const MAX_UPSCALE = 2.5;

export function ocrSize(width: number, height: number): { width: number; height: number } {
  const scale = Math.min(MAX_UPSCALE, TARGET_LONG_SIDE / Math.max(width, height, 1));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/**
 * Converts RGBA pixels to grey in place, then stretches the levels so the darkest 1%
 * become black and the lightest 1% white. Flat images are only made grey.
 */
export function greyAndStretch(pixels: Uint8ClampedArray): void {
  const histogram = new Uint32Array(256);
  for (let i = 0; i < pixels.length; i += 4) {
    const grey = Math.round(0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2]);
    pixels[i] = grey;
    histogram[grey] += 1;
  }

  const count = pixels.length / 4;
  const percentile = (fraction: number) => {
    let seen = 0;
    for (let level = 0; level < 256; level += 1) {
      seen += histogram[level];
      if (seen >= count * fraction) return level;
    }
    return 255;
  };
  const low = percentile(0.01);
  const high = percentile(0.99);
  const stretch = high - low >= 16;

  for (let i = 0; i < pixels.length; i += 4) {
    const grey = stretch ? ((pixels[i] - low) * 255) / (high - low) : pixels[i];
    pixels[i] = grey; // Uint8ClampedArray clamps to 0–255 and rounds
    pixels[i + 1] = pixels[i];
    pixels[i + 2] = pixels[i];
    pixels[i + 3] = 255;
  }
}

/** The cropped, scaled, greyscale image as a PNG, ready for OCR. */
export async function prepareForOcr(photo: Blob, crop: CropRect = WHOLE_PHOTO): Promise<Blob> {
  // Applies the photo's EXIF rotation, so the crop matches what was shown.
  const bitmap = await createImageBitmap(photo, { imageOrientation: 'from-image' });
  try {
    const sx = Math.round(crop.x * bitmap.width);
    const sy = Math.round(crop.y * bitmap.height);
    const sw = Math.max(1, Math.round(crop.width * bitmap.width));
    const sh = Math.max(1, Math.round(crop.height * bitmap.height));
    const size = ocrSize(sw, sh);

    const canvas = document.createElement('canvas');
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('This browser cannot prepare images.');
    context.imageSmoothingQuality = 'high';
    context.drawImage(bitmap, sx, sy, sw, sh, 0, 0, size.width, size.height);

    const image = context.getImageData(0, 0, size.width, size.height);
    greyAndStretch(image.data);
    context.putImageData(image, 0, 0);

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('The image could not be prepared.'))),
        'image/png',
      );
    });
  } finally {
    bitmap.close();
  }
}
