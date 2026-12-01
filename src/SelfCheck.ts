import { commands } from './commands';
import { SCREEN_HEIGHT, SCREEN_WIDTH } from './Constants';
import { AssetPaths } from './EmbeddedAssets';
import { encodeGif } from './Gifmaker';
import { decodePng, encodePng, scaleRgba } from './Image';
import { renderMap } from './MapRenderer';
import { MapLocations } from './mapping/MapLocation';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`Self-check failed: ${message}`);
}

/** Verifies bundled assets and pure-JS image code work without a ROM or network access. */
export async function selfCheck(): Promise<void> {
  const html = await Bun.file(AssetPaths.webIndex).text();
  assert(html.includes('<canvas'), 'web UI page is missing or invalid');

  const map = decodePng(await renderMap(MapLocations.PalletTown));
  assert(
    map.width === SCREEN_WIDTH && map.height === SCREEN_HEIGHT,
    'map render has the wrong size'
  );

  const blank = new Uint8Array(SCREEN_WIDTH * SCREEN_HEIGHT * 4).fill(255);
  const frame = decodePng(
    encodePng(scaleRgba(blank, SCREEN_WIDTH, SCREEN_HEIGHT, 3))
  );
  assert(frame.width === SCREEN_WIDTH * 3, 'frame scaling failed');

  const gif = encodeGif([encodePng(map), encodePng(map)]);
  assert(
    new TextDecoder().decode(gif.subarray(0, 6)) === 'GIF89a',
    'GIF encoding failed'
  );

  assert(commands.length > 0, 'no slash commands are bundled');
  for (const command of commands) command.data.toJSON();
}
