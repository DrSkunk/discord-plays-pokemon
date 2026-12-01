import { readdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { AttachmentBuilder } from 'discord.js';
import { applyPalette, GIFEncoder, quantize } from 'gifenc';
import { sendToGameChannel } from './DiscordClient';
import { decodePng } from './Image';
import { Log } from './Log';
import { fileTimestamp, Paths } from './Paths';

const FRAME_DELAY_MS = 100;

/** Encodes PNG frames into a looping GIF. Frames with a different size than the first are skipped. */
export function encodeGif(pngFrames: Uint8Array[]): Uint8Array {
  const gif = GIFEncoder();
  let size: { width: number; height: number } | null = null;
  for (const frame of pngFrames) {
    const { width, height, data } = decodePng(frame);
    size ??= { width, height };
    if (width !== size.width || height !== size.height) continue;
    // gifenc reads the underlying ArrayBuffer, so it needs an unshared, aligned copy.
    const rgba = new Uint8Array(data);
    const palette = quantize(rgba, 256);
    gif.writeFrame(applyPalette(rgba, palette), width, height, {
      palette,
      delay: FRAME_DELAY_MS,
    });
  }
  gif.finish();
  return gif.bytes();
}

/** Turns the frames collected since the last summary into a GIF and posts it. */
export async function makeGif(): Promise<void> {
  const files = (await readdir(Paths.framesCurrent))
    .filter((file) => file.endsWith('.png'))
    .sort();

  if (files.length <= 1) {
    Log.info(`Counted ${files.length} frame(s), not needed to post a gif.`);
    return;
  }
  Log.info(`Making summary GIF from ${files.length} frames`);

  const frames = await Promise.all(
    files.map((file) => readFile(path.join(Paths.framesCurrent, file)))
  );
  const gif = encodeGif(frames);
  const outputFile = path.join(Paths.framesSummary, `${fileTimestamp()}.gif`);
  await writeFile(outputFile, gif);

  await Promise.all(
    files.map((file) =>
      rename(
        path.join(Paths.framesCurrent, file),
        path.join(Paths.framesOld, file)
      )
    )
  );

  await sendToGameChannel({
    content: `Summary of the last two hours. ${files.length} moves were made.`,
    files: [new AttachmentBuilder(Buffer.from(gif), { name: 'summary.gif' })],
  });
}
