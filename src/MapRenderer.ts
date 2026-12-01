import { drawText } from './BitmapFont';
import { readAsset } from './EmbeddedAssets';
import { decodePng, drawImage, encodePng } from './Image';
import type { MapPosition } from './types/Stats';

/** Renders the Kanto town map with the player marker and the area name. */
export async function renderMap(position: MapPosition | null): Promise<Buffer> {
  const [background, ash] = await Promise.all([
    readAsset('mapBackground').then(decodePng),
    readAsset('ash').then(decodePng),
  ]);
  const map = { ...background, data: new Uint8Array(background.data) };
  if (position) {
    drawImage(map, ash, position.x, position.y);
  }
  drawText(map, position?.name ?? 'Unknown location', 9, 2);
  return encodePng(map);
}
