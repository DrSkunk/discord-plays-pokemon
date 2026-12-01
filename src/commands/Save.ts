import { SlashCommandBuilder } from 'discord.js';
import { getGameboyInstance } from '../GameboyClient';
import type { Command } from '../types/Command';

export const save: Command = {
  data: new SlashCommandBuilder()
    .setName('save')
    .setDescription('Save the current state to a new file')
    .addStringOption((option) =>
      option
        .setName('filename')
        .setDescription('Optional name (a timestamp is used if omitted)')
        .setRequired(false)
        .setMaxLength(64)
    )
    .setDefaultMemberPermissions(0),
  async execute(interaction) {
    const filename = interaction.options.getString('filename') ?? undefined;
    const saved = await getGameboyInstance().newSaveState(filename);
    await interaction.reply({ content: `Saved to \`${saved}\`` });
  },
};
