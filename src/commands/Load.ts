import { MessageFlags, SlashCommandBuilder } from 'discord.js';
import { getGameboyInstance } from '../GameboyClient';
import type { Command } from '../types/Command';

const MAX_LISTED_SAVES = 25;

export const load: Command = {
  data: new SlashCommandBuilder()
    .setName('load')
    .setDescription('Load a savefile or list available saves')
    .addStringOption((option) =>
      option
        .setName('filename')
        .setDescription('Save file to load (omit to list available saves)')
        .setRequired(false)
        .setAutocomplete(true)
    )
    .setDefaultMemberPermissions(0),
  async autocomplete(interaction) {
    const query = interaction.options.getFocused().toLowerCase();
    const saves = await getGameboyInstance().getSaveStates();
    await interaction.respond(
      saves
        .filter((save) => save.toLowerCase().includes(query))
        .slice(0, 25)
        .map((save) => ({ name: save, value: save }))
    );
  },
  async execute(interaction) {
    const saveStates = await getGameboyInstance().getSaveStates();
    const filename = interaction.options.getString('filename');

    if (filename === null) {
      const listed = saveStates.slice(0, MAX_LISTED_SAVES);
      const more =
        saveStates.length > listed.length
          ? `\n…and ${saveStates.length - listed.length} more`
          : '';
      await interaction.reply({
        content:
          saveStates.length === 0
            ? 'There are no saves yet.'
            : `Available saves (newest first):\n\`\`\`\n${listed.join('\n')}${more}\n\`\`\``,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const saveFile = filename.endsWith('.sav') ? filename : `${filename}.sav`;
    await getGameboyInstance().loadSaveState(saveFile);
    await interaction.reply({ content: `Loaded \`${saveFile}\`` });
  },
};
