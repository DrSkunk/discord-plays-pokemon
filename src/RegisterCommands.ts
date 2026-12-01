import { REST, Routes, type APIApplication } from 'discord.js';
import { commands } from './commands';
import type { Config } from './Config';
import { Log } from './Log';

/** Registers the slash commands in the configured guild (guild commands update instantly). */
export async function registerCommands(
  config: Pick<Config, 'DISCORD_TOKEN' | 'DISCORD_GUILD_ID'>,
  applicationId?: string
): Promise<void> {
  const rest = new REST({ version: '10' }).setToken(config.DISCORD_TOKEN);
  const appId =
    applicationId ??
    ((await rest.get(Routes.currentApplication())) as APIApplication).id;
  await rest.put(
    Routes.applicationGuildCommands(appId, config.DISCORD_GUILD_ID),
    {
      body: commands.map((command) => command.data.toJSON()),
    }
  );
  Log.info(`Registered ${commands.length} slash commands.`);
}
