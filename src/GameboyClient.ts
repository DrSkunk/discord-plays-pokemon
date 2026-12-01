import { readdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import Gameboy, { type SaveState } from 'serverboy';
import {
  FRAME_WAIT,
  FRAMES_PER_SECOND,
  KEY_HOLD_DURATION,
  SCREEN_HEIGHT,
  SCREEN_WIDTH,
  SETTLE_FRAMES,
} from './Constants';
import type { GameKey } from './enums/GameKey';
import { encodePng, scaleRgba } from './Image';
import { Log } from './Log';
import { MemoryReader } from './MemoryReader';
import { fileTimestamp, Paths, sanitizeSaveName } from './Paths';
import type { Stats } from './types/Stats';
import { UserError } from './UserError';

type ActiveInput = {
  key: GameKey;
  holdFrames: number;
  waitFrames: number;
  repeatsLeft: number;
  done: () => void;
};

type FrameWaiter = { frames: number; resolve: () => void };

export class GameboyClient {
  private _gameboy = new Gameboy();
  private _timer: ReturnType<typeof setInterval> | null = null;
  private _frameCount = 0;
  private _input: ActiveInput | null = null;
  private _waiters: FrameWaiter[] = [];
  private _frameCache = new Map<number, { frame: number; png: Buffer }>();
  private _romLoaded = false;

  loadRom(rom: Uint8Array): void {
    this._gameboy.loadRom(rom);
    this._romLoaded = true;
  }

  get frameCount(): number {
    return this._frameCount;
  }

  doFrame(): void {
    const input = this._input;
    if (input) {
      if (input.waitFrames > 0) {
        input.waitFrames--;
      } else if (input.holdFrames > 0) {
        // Hold the button for multiple frames so the game registers it.
        this._gameboy.pressKey(input.key);
        input.holdFrames--;
      } else if (input.repeatsLeft > 0) {
        input.repeatsLeft--;
        input.waitFrames = FRAME_WAIT;
        input.holdFrames = KEY_HOLD_DURATION;
      } else {
        this._input = null;
        input.done();
      }
    }

    this._gameboy.doFrame();
    this._frameCount++;

    if (this._waiters.length > 0) {
      this._waiters = this._waiters.filter((waiter) => {
        waiter.frames--;
        if (waiter.frames <= 0) {
          waiter.resolve();
          return false;
        }
        return true;
      });
    }
  }

  start(): void {
    if (!this._romLoaded) {
      throw new Error('Load a ROM before starting the emulator');
    }
    this._timer ??= setInterval(() => this.doFrame(), 1000 / FRAMES_PER_SECOND);
  }

  stop(): void {
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
    }
    this._input?.done();
    this._input = null;
    for (const waiter of this._waiters) waiter.resolve();
    this._waiters = [];
  }

  /** Resolves after `frames` emulated frames, or immediately if the emulator is stopped. */
  waitFrames(frames: number): Promise<void> {
    if (!this._timer || frames <= 0) {
      return Promise.resolve();
    }
    return new Promise((resolve) => this._waiters.push({ frames, resolve }));
  }

  /**
   * Presses a key `repeat` times. A new press replaces the one in progress.
   * Resolves once the game has had time to react, so a frame taken afterwards shows the result.
   */
  pressKey(key: GameKey, repeat = 1): Promise<void> {
    Log.info(`Pressing ${key}${repeat > 1 ? ` ${repeat}x` : ''}`);
    this._input?.done();
    return new Promise<void>((resolve) => {
      this._input = {
        key,
        holdFrames: KEY_HOLD_DURATION,
        waitFrames: 0,
        repeatsLeft: Math.max(0, repeat - 1),
        done: resolve,
      };
      if (!this._timer) {
        this._input = null;
        resolve();
      }
    }).then(() => this.waitFrames(SETTLE_FRAMES));
  }

  /** PNG of the current screen. Encoded at most once per emulated frame per scale. */
  getFrame(scale = 1): Buffer {
    const cached = this._frameCache.get(scale);
    if (cached && cached.frame === this._frameCount) {
      return cached.png;
    }
    const screen = this._gameboy.getScreen();
    const png = encodePng(
      scaleRgba(screen, SCREEN_WIDTH, SCREEN_HEIGHT, scale)
    );
    this._frameCache.set(scale, { frame: this._frameCount, png });
    return png;
  }

  // TODO only save when savefile changed
  async newSaveState(name?: string): Promise<string> {
    const fileName = `${name ? sanitizeSaveName(name) : fileTimestamp()}.sav`;
    const saveState = this._gameboy.saveState();
    await writeFile(
      path.join(Paths.saves, fileName),
      JSON.stringify(saveState)
    );
    Log.info('Saved new savefile to', fileName);
    return fileName;
  }

  /** Only loads files that are listed by `getSaveStates`, so user input can't escape the saves dir. */
  async loadSaveState(fileName: string): Promise<void> {
    const saveStates = await this.getSaveStates();
    if (!saveStates.includes(fileName)) {
      throw new UserError(`Save \`${fileName}\` does not exist.`);
    }
    const saveState = JSON.parse(
      await readFile(path.join(Paths.saves, fileName), 'utf8')
    ) as SaveState;
    this._gameboy.returnFromState(saveState);
    Log.info('Loaded savefile', fileName);
  }

  /** Save file names, newest first. */
  async getSaveStates(): Promise<string[]> {
    const files = (await readdir(Paths.saves)).filter((file) =>
      file.endsWith('.sav')
    );
    const withTimes = await Promise.all(
      files.map(async (file) => ({
        file,
        time: (await stat(path.join(Paths.saves, file))).mtimeMs,
      }))
    );
    return withTimes.sort((a, b) => b.time - a.time).map(({ file }) => file);
  }

  getStats(): Stats {
    return new MemoryReader(this._gameboy.getMemory()).readStats();
  }

  setFastRead(): void {
    // Text speed option byte in Pokémon Red/Blue.
    this._gameboy.getMemory()[0xd355] = 0x00;
  }
}

const instance = new GameboyClient();

export function getGameboyInstance(): GameboyClient {
  return instance;
}
