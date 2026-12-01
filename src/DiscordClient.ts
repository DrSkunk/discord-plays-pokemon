import {
  ActivityType,
  Client,
  Events,
  GatewayIntentBits,
  MessageFlags,
  type ChatInputCommandInteraction,
  type Interaction,
  type MessageCreateOptions,
} from 'discord.js';
import { commands } from './commands';
import { getConfig } from './Config';
import { BUTTON_PREFIX, frameController } from './FrameController';
import { Log } from './Log';
import { registerCommands } from './RegisterCommands';
import { UserError } from './UserError';

async function replyWithError(
  interaction: ChatInputCommandInteraction,
  error: unknown
): Promise<void> {
  const content =
    error instanceof UserError
      ? error.message
      : 'There was an error while executing this command!';
  try {
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp({ content, flags: MessageFlags.Ephemeral });
    } else {
      await interaction.reply({ content, flags: MessageFlags.Ephemeral });
    }
  } catch (replyError) {
    Log.error('Could not send error reply', replyError);
  }
}

async function handleInteraction(interaction: Interaction): Promise<void> {
  if (interaction.isButton()) {
    if (interaction.customId.startsWith(BUTTON_PREFIX)) {
      await frameController.handleButton(interaction);
    }
    return;
  }

  if (interaction.isAutocomplete()) {
    const command = commands.find(
      (c) => c.data.name === interaction.commandName
    );
    await command?.autocomplete?.(interaction);
    return;
  }

  if (!interaction.isChatInputCommand()) return;

  const command = commands.find((c) => c.data.name === interaction.commandName);
  if (!command) {
    Log.error(`No command matching ${interaction.commandName} was found.`);
    return;
  }
  try {
    await command.execute(interaction);
  } catch (error) {
    if (!(error instanceof UserError)) {
      Log.error(`Error executing /${interaction.commandName}:`, error);
    }
    await replyWithError(interaction, error);
  }
}

let client: Client | null = null;

export function createClient(): Client {
  const config = getConfig();
  client = new Client({ intents: [GatewayIntentBits.Guilds] });

  client.once(Events.ClientReady, async (ready) => {
    Log.info(`Logged in as ${ready.user.tag}`);
    ready.user.setActivity('Discord Plays Pokémon', {
      type: ActivityType.Playing,
    });
    try {
      await registerCommands(config, ready.application.id);
    } catch (error) {
      Log.error('Error registering slash commands:', error);
    }
  });

  client.on(Events.InteractionCreate, (interaction) => {
    handleInteraction(interaction).catch((error) =>
      Log.error('Error handling interaction:', error)
    );
  });

  client.on(Events.Error, (error) => Log.error('Discord client error:', error));

  return client;
}

/** Sends a message to the configured game channel. */
export async function sendToGameChannel(
  options: MessageCreateOptions
): Promise<void> {
  if (!client?.isReady()) {
    throw new Error('Discord client is not ready');
  }
  const channel = await client.channels.fetch(getConfig().DISCORD_CHANNEL_ID);
  if (!channel?.isSendable()) {
    throw new Error(
      'The configured DISCORD_CHANNEL_ID is not a text channel the bot can send to'
    );
  }
  await channel.send(options);
}
