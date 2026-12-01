import path from 'node:path';
import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import { getConfig } from '../Config';
import { getGamemode } from '../GameMode';
import type { Command } from '../types/Command';

export const settings: Command = {
  data: new SlashCommandBuilder()
    .setName('settings')
    .setDescription('Show the current loaded settings'),
  async execute(interaction) {
    const config = getConfig();
    const mode = getGamemode();
    const embed = new EmbedBuilder()
      .addFields(
        {
          name: 'Current mode',
          value: mode.charAt(0) + mode.slice(1).toLowerCase(),
        },
        {
          name: 'Democracy voting time',
          value: `${config.DEMOCRACY_MODE_TIMEOUT / 1000} seconds`,
        },
        { name: 'Romfile', value: `\`${path.basename(config.ROMFILE)}\`` },
        { name: 'Image scale', value: `x${config.SCALE}` },
        {
          name: 'Autosave interval',
          value:
            config.SAVESTATE_INTERVAL > 0
              ? `Every ${config.SAVESTATE_INTERVAL} minute(s)`
              : 'Disabled',
        }
      )
      .setFooter({
        text: 'Made with ❤️ by Sebastiaan Jansen / DrSkunk',
        iconURL: 'https://i.imgur.com/RPKkHMf.png',
      });
    await interaction.reply({ embeds: [embed] });
  },
};
