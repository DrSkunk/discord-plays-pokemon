import { expect, test } from 'bun:test';
import { MemoryReader } from '../src/MemoryReader';
import { ReverseCharMap } from '../src/mapping/CharMap';

function writeString(memory: number[], address: number, text: string) {
  [...text].forEach((char, i) => (memory[address + i] = ReverseCharMap[char]));
  memory[address + text.length] = 0x50;
}

function pokemonAt(
  memory: number[],
  index: number,
  moveId: number,
  pp: number
) {
  const base = 0xd16b + 44 * index;
  memory[base] = 0x54; // Pikachu
  memory[base + 8] = moveId;
  memory[base + 29] = pp;
  memory[base + 33] = 5;
}

test('reads party, names, time and status', () => {
  const memory = Array.from({ length: 0x10000 }, () => 0);
  writeString(memory, 0xd158, 'RED');
  writeString(memory, 0xd34a, 'BLUE');
  memory[0xd163] = 2;
  pokemonAt(memory, 0, 1, 10);
  pokemonAt(memory, 1, 1, 0xc0 | 20); // top bits are PP Ups
  memory[0xd16b + 4] = 0x03; // sleeping for 3 turns
  memory[0xda41] = 10; // hours
  memory[0xda43] = 5; // minutes

  const stats = new MemoryReader(memory).readStats();
  expect(stats.playerName).toBe('RED');
  expect(stats.rivalName).toBe('BLUE');
  expect(stats.time).toBe('10:05');
  expect(stats.pokemon.map((p) => p.name)).toEqual(['Pikachu', 'Pikachu']);
  expect(stats.pokemon[0].status.asleep).toBe(true);
  expect(stats.pokemon[0].moves[0].pp).toBe(10);
  expect(stats.pokemon[1].moves[0].pp).toBe(20);
});

test('does not crash on uninitialised memory', () => {
  const memory = Array.from({ length: 0x10000 }, () => 0xff);
  const stats = new MemoryReader(memory).readStats();
  expect(stats.pokemon).toEqual([]);
  expect(stats.location).toBeNull();
  expect(stats.playerName).toBe('Unknown');
});
