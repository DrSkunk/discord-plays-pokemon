import { MessageFlags, SlashCommandBuilder } from 'discord.js';
import { getConfig } from '../Config';
import { frameController } from '../FrameController';
import type { Command } from '../types/Command';

export const frame: Command = {
  data: new SlashCommandBuilder()
    .setName('frame')
    .setDescription('Show the latest frame with buttons to control the game'),
  async execute(interaction) {
    const channelId = getConfig().DISCORD_CHANNEL_ID;
    if (interaction.channelId !== channelId) {
      await interaction.reply({
        content: `The game is played in <#${channelId}>.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    await frameController.postFrame(interaction);
  },
};
