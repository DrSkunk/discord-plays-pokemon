import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { UserError } from './UserError';

const root = () => process.cwd();

export const Paths = {
  get roms() {
    return path.join(root(), 'roms');
  },
  get saves() {
    return path.join(root(), 'saves');
  },
  get framesCurrent() {
    return path.join(root(), 'frames', 'current');
  },
  get framesOld() {
    return path.join(root(), 'frames', 'old');
  },
  get framesSummary() {
    return path.join(root(), 'frames', 'summary');
  },
};

export async function ensureDataDirs(): Promise<void> {
  await Promise.all(
    [
      Paths.roms,
      Paths.saves,
      Paths.framesCurrent,
      Paths.framesOld,
      Paths.framesSummary,
    ].map((dir) => mkdir(dir, { recursive: true }))
  );
}

/** Looks in `roms/` first, then treats ROMFILE as a path relative to the working directory. */
export function resolveRomPath(romfile: string): string {
  const inRomsDir = path.join(Paths.roms, path.basename(romfile));
  if (path.basename(romfile) === romfile && existsSync(inRomsDir)) {
    return inRomsDir;
  }
  return path.resolve(root(), romfile);
}

/** ISO timestamp without characters that are invalid in Windows filenames. */
export function fileTimestamp(date = new Date()): string {
  return date.toISOString().replace(/[:.]/g, '-');
}

const MAX_SAVE_NAME_LENGTH = 64;

/** Turns user input into a bare save name (no directories, no extension). */
export function sanitizeSaveName(input: string): string {
  const name = input
    .trim()
    .replace(/\.sav$/i, '')
    .replace(/[^A-Za-z0-9_-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_SAVE_NAME_LENGTH);
  if (name === '') {
    throw new UserError(
      'Save names may only contain letters, numbers, `-` and `_`.'
    );
  }
  return name;
}
