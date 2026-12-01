import { AttachmentBuilder, SlashCommandBuilder } from 'discord.js';
import { getGameboyInstance } from '../GameboyClient';
import { renderMap } from '../MapRenderer';
import type { Command } from '../types/Command';

export const map: Command = {
  data: new SlashCommandBuilder()
    .setName('map')
    .setDescription('Show the current position on the map of Kanto'),
  async execute(interaction) {
    const { location } = getGameboyInstance().getStats();
    const attachment = new AttachmentBuilder(
      await renderMap(location?.location ?? null),
      { name: 'map.png' }
    );
    await interaction.reply({
      content: `Current location: **${location?.name ?? 'Unknown'}**`,
      files: [attachment],
    });
  },
};
