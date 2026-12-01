import { readFile } from 'node:fs/promises';
import type { Client } from 'discord.js';
import { getConfig } from './Config';
import { GIF_INTERVAL_MS } from './Constants';
import { createClient } from './DiscordClient';
import { getGameboyInstance } from './GameboyClient';
import { setGamemode } from './GameMode';
import { makeGif } from './Gifmaker';
import { Log } from './Log';
import { ensureDataDirs, resolveRomPath } from './Paths';
import { registerCommands } from './RegisterCommands';
import { selfCheck } from './SelfCheck';
import { startWebServer, type WebServer } from './WebServer';

const USAGE =
  'Usage: <executable> [--help | --check | --register]\n' +
  '  No option    Start the bot using .env in the current directory\n' +
  '  --register   Register slash commands using .env\n' +
  '  --check      Check bundled assets and image encoding offline\n' +
  '  --help       Show this help';

async function loadLatestSave(): Promise<void> {
  const gameboy = getGameboyInstance();
  const [latest] = await gameboy.getSaveStates();
  if (latest) {
    Log.info(`Loading latest save ${latest}`);
    await gameboy.loadSaveState(latest);
  } else {
    Log.info('No savestates yet, not automatically loading latest save.');
  }
}

async function startBot(): Promise<void> {
  const config = getConfig();
  Log.setLevel(config.LOG_LEVEL);
  Log.info('Starting Discord Plays Pokémon');
  setGamemode(config.MODE);

  process.on('unhandledRejection', (reason) => {
    Log.error('Unhandled promise rejection', reason);
  });

  await ensureDataDirs();

  const romPath = resolveRomPath(config.ROMFILE);
  let rom: Buffer;
  try {
    rom = await readFile(romPath);
  } catch {
    throw new Error(
      `ROM file ${config.ROMFILE} could not be found (looked for ${romPath}). Put it in the 'roms' directory.`
    );
  }

  const gameboy = getGameboyInstance();
  gameboy.loadRom(rom);
  gameboy.start();
  await loadLatestSave();

  const timers: ReturnType<typeof setInterval>[] = [];
  if (config.SAVESTATE_INTERVAL > 0) {
    timers.push(
      setInterval(
        () => {
          gameboy
            .newSaveState()
            .catch((error) => Log.error('Autosave failed', error));
        },
        config.SAVESTATE_INTERVAL * 60 * 1000
      )
    );
  }
  timers.push(
    setInterval(() => {
      makeGif().catch((error) =>
        Log.error('Failed to make summary GIF', error)
      );
    }, GIF_INTERVAL_MS)
  );

  let webServer: WebServer | null = null;
  if (config.WEB_PORT > 0) {
    webServer = startWebServer(config);
  }

  const client: Client = createClient();

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    Log.info(`Received ${signal}, saving and shutting down.`);
    timers.forEach(clearInterval);
    webServer?.stop();
    gameboy
      .newSaveState()
      .catch((error) => Log.error('Failed to save on shutdown', error))
      .then(() => gameboy.stop())
      .then(() => client.destroy())
      .catch((error) => Log.error('Error during shutdown', error))
      .finally(() => process.exit(0));
  };
  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));

  try {
    await client.login(config.DISCORD_TOKEN);
  } catch (error) {
    timers.forEach(clearInterval);
    webServer?.stop();
    gameboy.stop();
    await client.destroy();
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to log in to Discord: ${message}`, {
      cause: error,
    });
  }
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.length > 1) {
    throw new Error('Expected at most one option. Use --help for usage.');
  }

  switch (args[0]) {
    case undefined:
      await startBot();
      break;
    case '--help':
    case '-h':
      Log.log(USAGE);
      break;
    case '--register':
      await registerCommands(getConfig());
      break;
    case '--check':
      await selfCheck();
      Log.info(
        'Self-check passed: assets, map rendering, PNG and GIF encoding.'
      );
      break;
    default:
      throw new Error(`Unknown option: ${args[0]}. Use --help for usage.`);
  }
}

try {
  await main();
} catch (error) {
  Log.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
