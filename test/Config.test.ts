import { describe, expect, test } from 'bun:test';
import { parseConfig } from '../src/Config';
import { Gamemode } from '../src/enums/Gamemode';

const base = {
  DISCORD_TOKEN: 'token',
  DISCORD_GUILD_ID: '123456789012345678',
  DISCORD_CHANNEL_ID: '123456789012345679',
  ROMFILE: 'red.gb',
};

describe('parseConfig', () => {
  test('applies defaults for empty optional values', () => {
    const config = parseConfig({ ...base, MODE: '', SCALE: '', WEB_TOKEN: '' });
    expect(config.MODE).toBe(Gamemode.Anarchy);
    expect(config.SCALE).toBe(3);
    expect(config.WEB_PORT).toBe(2020);
    expect(config.WEB_HOST).toBe('127.0.0.1');
    expect(config.WEB_TOKEN).toBeUndefined();
  });

  test('accepts lowercase mode and 0 to disable autosave and the web UI', () => {
    const config = parseConfig({
      ...base,
      MODE: 'democracy',
      SAVESTATE_INTERVAL: '0',
      WEB_PORT: '0',
    });
    expect(config.MODE).toBe(Gamemode.Democracy);
    expect(config.SAVESTATE_INTERVAL).toBe(0);
    expect(config.WEB_PORT).toBe(0);
  });

  test('rejects values that parseInt used to let through', () => {
    expect(() => parseConfig({ ...base, SCALE: 'abc' })).toThrow('SCALE');
    expect(() => parseConfig({ ...base, SCALE: '7' })).toThrow('SCALE');
    expect(() =>
      parseConfig({ ...base, DEMOCRACY_MODE_TIMEOUT: '1.5' })
    ).toThrow('DEMOCRACY_MODE_TIMEOUT');
  });

  test('lists every missing required value', () => {
    expect(() => parseConfig({})).toThrow(
      /DISCORD_TOKEN[\s\S]*DISCORD_GUILD_ID[\s\S]*DISCORD_CHANNEL_ID[\s\S]*ROMFILE/
    );
  });
});
