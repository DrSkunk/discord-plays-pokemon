export const GameKeys = [
  'UP',
  'DOWN',
  'LEFT',
  'RIGHT',
  'A',
  'B',
  'START',
  'SELECT',
] as const;

export type GameKey = (typeof GameKeys)[number];

export function isGameKey(value: unknown): value is GameKey {
  return GameKeys.includes(value as GameKey);
}
