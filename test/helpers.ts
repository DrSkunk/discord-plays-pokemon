import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

/** A 32 KiB ROM-only cartridge whose code loops forever. */
export function createTestRom(): Uint8Array {
  const rom = new Uint8Array(0x8000);
  rom.set([0x00, 0xc3, 0x50, 0x01], 0x100); // nop; jp 0x150
  rom.set([0x18, 0xfe], 0x150); // jr -2
  let checksum = 0;
  for (let i = 0x134; i <= 0x14c; i++)
    checksum = (checksum - rom[i] - 1) & 0xff;
  rom[0x14d] = checksum;
  return rom;
}

/** Runs `fn` with the working directory set to a fresh temp dir. */
export async function inTempDir<T>(
  fn: (dir: string) => Promise<T>
): Promise<T> {
  const previous = process.cwd();
  const dir = await realpath(await mkdtemp(path.join(tmpdir(), 'dpp-test-')));
  process.chdir(dir);
  try {
    return await fn(dir);
  } finally {
    process.chdir(previous);
    await rm(dir, { recursive: true, force: true });
  }
}
