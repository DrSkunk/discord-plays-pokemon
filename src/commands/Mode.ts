import { SlashCommandBuilder } from 'discord.js';
import { Gamemode } from '../enums/Gamemode';
import { frameController } from '../FrameController';
import { setGamemode } from '../GameMode';
import type { Command } from '../types/Command';

export const mode: Command = {
  data: new SlashCommandBuilder()
    .setName('mode')
    .setDescription('Change the mode to Anarchy or Democracy mode')
    .addStringOption((option) =>
      option
        .setName('gamemode')
        .setDescription('The game mode to set')
        .setRequired(true)
        .addChoices(
          {
            name: 'Anarchy (every press is executed)',
            value: Gamemode.Anarchy,
          },
          { name: 'Democracy (most votes executed)', value: Gamemode.Democracy }
        )
    )
    .setDefaultMemberPermissions(0),
  async execute(interaction) {
    const newMode = interaction.options.getString('gamemode', true) as Gamemode;
    setGamemode(newMode);
    frameController.refresh();
    await interaction.reply({ content: `Mode set to \`${newMode}\`` });
  },
};
