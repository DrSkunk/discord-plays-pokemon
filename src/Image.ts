import { PNG } from 'pngjs';

export type RgbaImage = { width: number; height: number; data: Uint8Array };

/** Nearest-neighbour upscale of an RGBA buffer. */
export function scaleRgba(
  source: ArrayLike<number>,
  width: number,
  height: number,
  scale: number
): RgbaImage {
  if (source.length < width * height * 4) {
    throw new Error(
      `Expected ${width * height * 4} bytes of RGBA data, got ${source.length}`
    );
  }
  const outWidth = width * scale;
  const outHeight = height * scale;
  const data = new Uint8Array(outWidth * outHeight * 4);
  for (let y = 0; y < height; y++) {
    const row = new Uint8Array(outWidth * 4);
    for (let x = 0; x < width; x++) {
      const src = (y * width + x) * 4;
      for (let sx = 0; sx < scale; sx++) {
        const dst = (x * scale + sx) * 4;
        row[dst] = source[src];
        row[dst + 1] = source[src + 1];
        row[dst + 2] = source[src + 2];
        row[dst + 3] = source[src + 3];
      }
    }
    for (let sy = 0; sy < scale; sy++) {
      data.set(row, (y * scale + sy) * outWidth * 4);
    }
  }
  return { width: outWidth, height: outHeight, data };
}

export function encodePng(image: RgbaImage): Buffer {
  const png = new PNG({ width: image.width, height: image.height });
  png.data = Buffer.from(
    image.data.buffer,
    image.data.byteOffset,
    image.data.byteLength
  );
  return PNG.sync.write(png);
}

export function decodePng(buffer: Uint8Array): RgbaImage {
  const png = PNG.sync.read(Buffer.from(buffer));
  return { width: png.width, height: png.height, data: png.data };
}

/** Alpha-blends `source` onto `target` at the given position, clipping at the edges. */
export function drawImage(
  target: RgbaImage,
  source: RgbaImage,
  left: number,
  top: number
): void {
  for (let y = 0; y < source.height; y++) {
    const ty = top + y;
    if (ty < 0 || ty >= target.height) continue;
    for (let x = 0; x < source.width; x++) {
      const tx = left + x;
      if (tx < 0 || tx >= target.width) continue;
      const s = (y * source.width + x) * 4;
      const t = (ty * target.width + tx) * 4;
      const alpha = source.data[s + 3] / 255;
      for (let c = 0; c < 3; c++) {
        target.data[t + c] = Math.round(
          source.data[s + c] * alpha + target.data[t + c] * (1 - alpha)
        );
      }
      target.data[t + 3] = Math.max(target.data[t + 3], source.data[s + 3]);
    }
  }
}
