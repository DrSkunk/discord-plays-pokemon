import { describe, expect, test } from 'bun:test';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileTimestamp, resolveRomPath, sanitizeSaveName } from '../src/Paths';
import { inTempDir } from './helpers';

describe('sanitizeSaveName', () => {
  test('strips directories, extensions and unsafe characters', () => {
    expect(sanitizeSaveName('../../etc/passwd')).toBe('etc-passwd');
    expect(sanitizeSaveName('before gym.sav')).toBe('before-gym');
    expect(sanitizeSaveName('C:\\temp\\x')).toBe('C-temp-x');
  });

  test('rejects names without usable characters', () => {
    expect(() => sanitizeSaveName('../..')).toThrow();
    expect(() => sanitizeSaveName('   ')).toThrow();
  });
});

test('fileTimestamp contains no characters Windows rejects in filenames', () => {
  expect(fileTimestamp(new Date('2026-01-02T03:04:05.678Z'))).toBe(
    '2026-01-02T03-04-05-678Z'
  );
});

test('resolveRomPath prefers roms/ and falls back to a path', async () => {
  await inTempDir(async (dir) => {
    await mkdir(path.join(dir, 'roms'));
    await writeFile(path.join(dir, 'roms', 'red.gb'), '');
    expect(resolveRomPath('red.gb')).toBe(path.join(dir, 'roms', 'red.gb'));
    expect(resolveRomPath('games/blue.gb')).toBe(
      path.join(dir, 'games', 'blue.gb')
    );
  });
});
