import { Log } from './Log';
import { CharMap } from './mapping/CharMap';
import { Locations } from './mapping/Locations';
import { Moves } from './mapping/Moves';
import { Names } from './mapping/Names';
import { Types } from './mapping/Types';
import type { Gym } from './types/Gym';
import type { Move } from './types/Move';
import type { Pokemon } from './types/Pokemon';
import type { Stats } from './types/Stats';
import type { Status } from './types/Status';

const MAX_PARTY_SIZE = 6;
const POKEMON_STRUCT_SIZE = 44;
const NAME_LENGTH = 11;

export class MemoryReader {
  private _memory: ArrayLike<number>;
  constructor(memory: ArrayLike<number>) {
    this._memory = memory;
  }

  readStats(): Stats {
    // Mappings from https://datacrystal.romhacking.net/wiki/Pok%C3%A9mon_Red/Blue:RAM_map#Player
    // Before a save is loaded, RAM contains garbage, so every lookup is guarded.
    const amountOfPokemon = Math.min(this._memory[0xd163], MAX_PARTY_SIZE);
    const playerName = this.readString(0xd158);
    const rivalName = this.readString(0xd34a);
    const pokemon: Pokemon[] = [];
    for (let i = 0; i < amountOfPokemon; i++) {
      const read = this.readPokemon(i);
      if (read) pokemon.push(read);
    }

    const money = this.readMoney();
    const totalHours = this.readDoubleNumber(0xda40);
    const hours = Math.floor(totalHours % 24);
    const minutes = this.readDoubleNumber(0xda42);
    const time = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
    const gyms = this.readGyms();
    const location = Locations[this._memory[0xd35e]] ?? null;

    return {
      playerName: playerName || 'Unknown',
      rivalName: rivalName || 'Unknown',
      pokemon,
      money,
      time,
      gyms,
      location,
    };
  }

  private readPokemon(pokemonIndex: number): Pokemon | null {
    const baseAddress = 0xd16b + POKEMON_STRUCT_SIZE * pokemonIndex;

    const name = Names[this._memory[baseAddress] - 1];
    if (!name) {
      return null;
    }
    const imageName = name.toLowerCase().replace('♂', '-m').replace('♀', '-f');
    const image = `https://img.pokemondb.net/sprites/bank/normal/${imageName}.png`;
    const hp = this.readDoubleNumber(baseAddress + 1);
    const status = this.getStatus(this._memory[baseAddress + 4]);

    const types = [Types[this._memory[baseAddress + 5]] ?? 'Unknown'];
    const type2 = Types[this._memory[baseAddress + 6]];
    if (type2 && type2 !== types[0]) {
      types.push(type2);
    }
    const moves: Move[] = [];
    for (let slot = 0; slot < 4; slot++) {
      const move = Moves[this._memory[baseAddress + 8 + slot] - 1];
      if (move) {
        // Copy so two pokémon with the same move don't share PP.
        moves.push({
          ...move,
          pp: this._memory[baseAddress + 29 + slot] & 0x3f,
        });
      }
    }

    const level = this._memory[baseAddress + 33];
    const maxHP = this.readDoubleNumber(baseAddress + 34);
    const attack = this.readDoubleNumber(baseAddress + 36);
    const defense = this.readDoubleNumber(baseAddress + 38);
    const speed = this.readDoubleNumber(baseAddress + 40);
    const special = this.readDoubleNumber(baseAddress + 42);

    // nickname offset = 11
    const nickname =
      this.readString(0xd2b5 + NAME_LENGTH * pokemonIndex) || name;

    const url = 'https://pokemondb.net/pokedex/' + imageName;

    return {
      name,
      image,
      nickname,
      status,
      types,
      moves,
      hp,
      maxHP,
      level,
      attack,
      defense,
      speed,
      special,
      url,
    };
  }

  private readGyms(): Gym[] {
    const gymMemory = this._memory[0xd356];
    function testBit(mask: number) {
      return (gymMemory & mask) !== 0;
    }
    const gyms: Gym[] = [
      {
        name: 'Brock',
        done: testBit(1),
      },
      {
        name: 'Misty',
        done: testBit(1 << 1),
      },
      {
        name: 'Lt. Surge',
        done: testBit(1 << 2),
      },
      {
        name: 'Erika',
        done: testBit(1 << 3),
      },
      {
        name: 'Koga',
        done: testBit(1 << 4),
      },
      {
        name: 'Sabrina',
        done: testBit(1 << 5),
      },
      {
        name: 'Blaine',
        done: testBit(1 << 6),
      },
      {
        name: 'Giovanni',
        done: testBit(1 << 7),
      },
    ];
    return gyms;
  }

  private readDoubleNumber(i: number): number {
    return (this._memory[i] << 8) + this._memory[i + 1];
  }

  private readMoney(): number {
    // from https://gist.github.com/joaomaia/3892692
    const bcd2number = (bcd: number[]) => {
      let n = 0;
      let m = 1;
      for (let i = 0; i < bcd.length; i += 1) {
        n += (bcd[bcd.length - 1 - i] & 0x0f) * m;
        n += ((bcd[bcd.length - 1 - i] >> 4) & 0x0f) * m * 10;
        m *= 100;
      }
      return n;
    };

    const money = bcd2number([
      this._memory[0xd347],
      this._memory[0xd348],
      this._memory[0xd349],
    ]);
    return money;
  }

  private getStatus(statusByte: number): Status {
    // bitmask from https://bulbapedia.bulbagarden.net/wiki/Pok%C3%A9mon_data_structure_(Generation_I)
    // bit  value condition
    //  0-2 0x07 	Asleep (sleep counter)
    //  4 	0x08 	Poisoned
    //  5 	0x10 	Burned
    //  6 	0x20 	Frozen
    //  7 	0x40 	Paralyzed
    const status = {
      asleep: (statusByte & 0x07) !== 0,
      poisoned: (statusByte & (1 << 3)) !== 0,
      burned: (statusByte & (1 << 4)) !== 0,
      frozen: (statusByte & (1 << 5)) !== 0,
      paralyzed: (statusByte & (1 << 6)) !== 0,
    };
    return status;
  }

  private readString(start: number): string {
    const end = start + NAME_LENGTH;
    let stringBuffer = '';
    for (let i = start; i < end; i++) {
      // 0x50 terminates the string.
      if (this._memory[i] === 0x50) {
        return stringBuffer;
      }
      stringBuffer += CharMap[this._memory[i]] ?? '';
    }
    Log.debug(`No string terminator found at 0x${start.toString(16)}`);
    return '';
  }
}
