import { expect, test } from 'bun:test';
import { decodePng, encodePng, scaleRgba } from '../src/Image';
import { encodeGif } from '../src/Gifmaker';

test('scaleRgba repeats each pixel scale x scale times', () => {
  const red = [255, 0, 0, 255];
  const blue = [0, 0, 255, 255];
  const scaled = scaleRgba([...red, ...blue], 2, 1, 2);
  expect(scaled.width).toBe(4);
  expect(scaled.height).toBe(2);
  const row = [...red, ...red, ...blue, ...blue];
  expect([...scaled.data]).toEqual([...row, ...row]);
});

test('encoded PNGs decode to the same pixels', () => {
  const image = scaleRgba(new Uint8Array(160 * 144 * 4).fill(200), 160, 144, 3);
  const decoded = decodePng(encodePng(image));
  expect(decoded.width).toBe(480);
  expect(
    Buffer.compare(Buffer.from(decoded.data), Buffer.from(image.data))
  ).toBe(0);
});

test('encodeGif skips frames whose size differs from the first', () => {
  const small = encodePng(
    scaleRgba(new Uint8Array(4 * 4 * 4).fill(255), 4, 4, 1)
  );
  const large = encodePng(
    scaleRgba(new Uint8Array(4 * 4 * 4).fill(255), 4, 4, 2)
  );
  const gif = encodeGif([small, large, small]);
  expect(new TextDecoder().decode(gif.subarray(0, 6))).toBe('GIF89a');
  // Two image descriptors (0x2c) follow graphic control extensions (0x21 0xf9).
  let frames = 0;
  for (let i = 0; i < gif.length - 1; i++) {
    if (gif[i] === 0x21 && gif[i + 1] === 0xf9) frames++;
  }
  expect(frames).toBe(2);
});
