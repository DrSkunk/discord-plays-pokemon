import ash from '../assets/ash.png' with { type: 'file' };
import webIndexImport from '../assets/index.html' with { type: 'file' };
import mapBackground from '../assets/map_bg.png' with { type: 'file' };

// Bun types every .html import as an HTMLBundle, but `type: 'file'` yields a path.
const webIndex = webIndexImport as unknown as string;

export const AssetPaths = { ash, mapBackground, webIndex } as const;

export function readAsset(name: keyof typeof AssetPaths): Promise<Uint8Array> {
  return Bun.file(AssetPaths[name]).bytes();
}
