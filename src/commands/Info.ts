import { EmbedBuilder, MessageFlags, SlashCommandBuilder } from 'discord.js';
import { getGameboyInstance } from '../GameboyClient';
import type { Command } from '../types/Command';
import type { Pokemon } from '../types/Pokemon';
import type { Stats } from '../types/Stats';

function overviewEmbed(stats: Stats): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setAuthor({ name: stats.playerName })
    .addFields(
      { name: 'Money', value: `₽${stats.money}`, inline: true },
      { name: 'Rival', value: stats.rivalName, inline: true },
      { name: 'Time', value: stats.time, inline: true },
      {
        name: 'Location',
        value: `${stats.location?.name ?? 'Unknown'}\nRun \`/map\` for full map`,
        inline: true,
      },
      ...stats.pokemon.map(({ nickname, name, level, hp, maxHP }, i) => ({
        name: `${i + 1} ${nickname}`,
        value: `${name} lvl ${level}\n${hp}/${maxHP} HP`,
        inline: true,
      }))
    );
  if (stats.pokemon.length > 0) {
    embed.addFields({
      name: 'Detailed info',
      value:
        'Run `/info pokemon:1` to view info about the first pokémon, `/info pokemon:2` for the second and so on.',
    });
  }
  embed.addFields({
    name: 'Badges',
    value: stats.gyms
      .map(({ name, done }) => `${name}: ${done ? 'Done' : 'Not done'}`)
      .join(', '),
  });
  return embed;
}

function pokemonEmbed(pokemon: Pokemon): EmbedBuilder {
  const status =
    Object.keys(pokemon.status)
      .filter((status) => pokemon.status[status])
      .join(', ') || 'No status';
  return new EmbedBuilder()
    .setAuthor({ name: pokemon.nickname })
    .setTitle(`${pokemon.name} lvl ${pokemon.level}`)
    .setURL(pokemon.url)
    .setThumbnail(pokemon.image)
    .addFields(
      { name: 'HP', value: `${pokemon.hp}/${pokemon.maxHP}`, inline: true },
      { name: 'Type', value: pokemon.types.join(', '), inline: true },
      { name: 'Status', value: status, inline: true },
      {
        name: 'Moves',
        value:
          pokemon.moves
            .map(({ name, pp, maxPp }) => `${name} ${pp}/${maxPp} PP`)
            .join(', ') || 'None',
      },
      { name: 'Attack', value: String(pokemon.attack), inline: true },
      { name: 'Defense', value: String(pokemon.defense), inline: true },
      { name: 'Speed', value: String(pokemon.speed), inline: true },
      { name: 'Special', value: String(pokemon.special), inline: true }
    );
}

export const info: Command = {
  data: new SlashCommandBuilder()
    .setName('info')
    .setDescription('Show info about the player and the pokémon in the party')
    .addIntegerOption((option) =>
      option
        .setName('pokemon')
        .setDescription('Pokémon number (1-6) for detailed info')
        .setRequired(false)
        .setMinValue(1)
        .setMaxValue(6)
    ),
  async execute(interaction) {
    const stats = getGameboyInstance().getStats();
    const pokemonNumber = interaction.options.getInteger('pokemon');

    if (pokemonNumber === null) {
      await interaction.reply({ embeds: [overviewEmbed(stats)] });
      return;
    }
    const pokemon = stats.pokemon[pokemonNumber - 1];
    if (!pokemon) {
      await interaction.reply({
        content: `There is no pokémon in slot ${pokemonNumber}. The party has ${stats.pokemon.length} pokémon.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    await interaction.reply({ embeds: [pokemonEmbed(pokemon)] });
  },
};
