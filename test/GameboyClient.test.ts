import { afterEach, expect, test } from 'bun:test';
import { readdir } from 'node:fs/promises';
import { GameboyClient } from '../src/GameboyClient';
import { ensureDataDirs, Paths } from '../src/Paths';
import { createTestRom, inTempDir } from './helpers';

let client: GameboyClient | null = null;
afterEach(() => client?.stop());

function startClient(): GameboyClient {
  client = new GameboyClient();
  client.loadRom(createTestRom());
  client.start();
  return client;
}

test('pressKey resolves after the input and settle frames have run', async () => {
  const gameboy = startClient();
  const before = gameboy.frameCount;
  await gameboy.pressKey('A', 2);
  expect(gameboy.frameCount - before).toBeGreaterThan(70);
});

test('frames are cached per emulated frame', () => {
  const gameboy = startClient();
  expect(gameboy.getFrame(2)).toBe(gameboy.getFrame(2));
});

test('saves with sanitized names and only loads listed saves', async () => {
  await inTempDir(async () => {
    await ensureDataDirs();
    const gameboy = startClient();
    expect(await gameboy.newSaveState('../evil name')).toBe('evil-name.sav');
    expect(await readdir(Paths.saves)).toEqual(['evil-name.sav']);
    await gameboy.loadSaveState('evil-name.sav');
    expect(gameboy.loadSaveState('../package.json')).rejects.toThrow(
      'does not exist'
    );
  });
});
