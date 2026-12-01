import { Gamemode } from './enums/Gamemode';

let current: Gamemode = Gamemode.Anarchy;

export function getGamemode(): Gamemode {
  return current;
}

export function setGamemode(mode: Gamemode): void {
  current = mode;
}
