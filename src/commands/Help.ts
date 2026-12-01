import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import { REPO_URL } from '../Constants';
import type { Command } from '../types/Command';
import { commands } from './index';

export const help: Command = {
  data: new SlashCommandBuilder()
    .setName('help')
    .setDescription('Display help information about Discord Plays Pokémon'),
  async execute(interaction) {
    const embed = new EmbedBuilder()
      .setTitle('Discord Plays Pokémon')
      .setDescription(`Visit ${REPO_URL} for the source code`)
      .setURL(REPO_URL)
      .addFields(
        commands.map(({ data }) => ({
          name: `/${data.name}`,
          value: data.description,
        }))
      )
      .setFooter({
        text: 'Made with ❤️ by Sebastiaan Jansen / DrSkunk',
        iconURL: 'https://i.imgur.com/RPKkHMf.png',
      });
    await interaction.reply({ embeds: [embed] });
  },
};
