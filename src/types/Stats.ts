import type { Gym } from './Gym';
import type { Pokemon } from './Pokemon';

export type MapPosition = {
  name: string;
  x: number;
  y: number;
};

export type Location = {
  name: string;
  location: MapPosition;
};

export type Stats = {
  playerName: string;
  rivalName: string;
  pokemon: Pokemon[];
  money: number;
  time: string;
  gyms: Gym[];
  /** `null` when the game has not loaded a known map yet. */
  location: Location | null;
};
