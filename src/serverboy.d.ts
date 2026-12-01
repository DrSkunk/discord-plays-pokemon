declare module 'serverboy' {
  export type SaveState = unknown[];

  export default class Gameboy {
    static KEYMAP: Record<string, number>;
    loadRom(rom: Uint8Array): boolean;
    doFrame(): number[];
    pressKey(key: string): void;
    getScreen(): number[];
    getMemory(): number[];
    saveState(): SaveState;
    returnFromState(saveState: SaveState): void;
  }
}
