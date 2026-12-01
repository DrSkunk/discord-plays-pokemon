import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
  type ButtonInteraction,
  type ChatInputCommandInteraction,
  type Message,
  type MessageEditOptions,
} from 'discord.js';
import { getConfig } from './Config';
import { Gamemode } from './enums/Gamemode';
import { isGameKey, type GameKey } from './enums/GameKey';
import { getGameboyInstance } from './GameboyClient';
import { getGamemode } from './GameMode';
import { Log } from './Log';
import { fileTimestamp, Paths } from './Paths';
import { REPEAT_OPTIONS, VoteTally } from './VoteTally';

export const BUTTON_PREFIX = 'pokemon:';

const PROMPT = 'Which button do you want to press?';

export type ButtonAction =
  | { type: 'key'; key: GameKey }
  | { type: 'repeat'; repeat: number }
  | { type: 'refresh' };

export function parseButtonId(customId: string): ButtonAction | null {
  if (!customId.startsWith(BUTTON_PREFIX)) return null;
  const [type, value] = customId.slice(BUTTON_PREFIX.length).split(':');
  if (type === 'refresh') return { type: 'refresh' };
  if (type === 'key' && isGameKey(value)) return { type: 'key', key: value };
  if (type === 'repeat') {
    const repeat = Number(value);
    if ((REPEAT_OPTIONS as readonly number[]).includes(repeat)) {
      return { type: 'repeat', repeat };
    }
  }
  return null;
}

function button(id: string, label: string, style: ButtonStyle): ButtonBuilder {
  return new ButtonBuilder()
    .setCustomId(BUTTON_PREFIX + id)
    .setLabel(label)
    .setStyle(style);
}

export function createGameButtons(
  mode: Gamemode
): ActionRowBuilder<ButtonBuilder>[] {
  const rows = [
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      button('key:UP', '↑', ButtonStyle.Primary),
      button('key:DOWN', '↓', ButtonStyle.Primary),
      button('key:LEFT', '←', ButtonStyle.Primary),
      button('key:RIGHT', '→', ButtonStyle.Primary)
    ),
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      button('key:A', 'A', ButtonStyle.Success),
      button('key:B', 'B', ButtonStyle.Danger),
      button('key:START', 'Start', ButtonStyle.Secondary),
      button('key:SELECT', 'Select', ButtonStyle.Secondary)
    ),
  ];
  if (mode === Gamemode.Democracy) {
    rows.push(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        REPEAT_OPTIONS.map((repeat) =>
          button(`repeat:${repeat}`, `${repeat}x`, ButtonStyle.Secondary)
        )
      )
    );
  }
  rows.push(
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      button('refresh', '🔄 New Frame', ButtonStyle.Secondary)
    )
  );
  return rows;
}

function frameMessage(content: string) {
  const attachment = new AttachmentBuilder(
    getGameboyInstance().getFrame(getConfig().SCALE),
    { name: 'frame.png' }
  );
  return {
    content,
    files: [attachment],
    attachments: [],
    components: createGameButtons(getGamemode()),
  } satisfies MessageEditOptions;
}

/** Stores an unscaled frame for the periodic summary GIF. */
async function saveFrameForGif(): Promise<void> {
  try {
    await writeFile(
      path.join(Paths.framesCurrent, `${fileTimestamp()}.png`),
      getGameboyInstance().getFrame(1)
    );
  } catch (error) {
    Log.error('Failed to write frame to disk', error);
  }
}

type DemocracyRound = { tally: VoteTally; endsAt: number };

class FrameController {
  private _activeMessage: Message | null = null;
  private _round: DemocracyRound | null = null;
  private _pendingEdit: (() => MessageEditOptions) | null = null;
  private _editing = false;

  /** Coalesces edits so rapid clicks don't queue up a backlog of uploads. */
  private requestEdit(build: () => MessageEditOptions): void {
    this._pendingEdit = build;
    if (!this._editing) void this.flushEdits();
  }

  private async flushEdits(): Promise<void> {
    this._editing = true;
    try {
      while (this._pendingEdit && this._activeMessage) {
        const build = this._pendingEdit;
        this._pendingEdit = null;
        try {
          await this._activeMessage.edit(build());
        } catch (error) {
          Log.error('Failed to update the frame message', error);
        }
      }
    } finally {
      this._editing = false;
    }
  }

  private roundContent(): string {
    if (!this._round) return PROMPT;
    const closes = Math.ceil(this._round.endsAt / 1000);
    return `Voting closes <t:${closes}:R>.\n${this._round.tally.summary()}`;
  }

  async postFrame(interaction: ChatInputCommandInteraction): Promise<void> {
    const previous = this._activeMessage;
    const response = await interaction.reply({
      ...frameMessage(this._round ? this.roundContent() : PROMPT),
      withResponse: true,
    });
    const message = response.resource?.message;
    if (!message) {
      throw new Error('Discord did not return the frame message');
    }
    this._activeMessage = message;
    if (previous && previous.id !== message.id) {
      previous
        .edit({ components: [] })
        .catch((error) =>
          Log.debug('Could not disable old frame buttons', error)
        );
    }
  }

  async handleButton(interaction: ButtonInteraction): Promise<void> {
    const action = parseButtonId(interaction.customId);
    if (!action) return;

    if (
      this._activeMessage &&
      interaction.message.id !== this._activeMessage.id
    ) {
      await interaction.reply({
        content: `This frame is outdated. Use the latest one: ${this._activeMessage.url}`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    // After a restart the controller has no message yet; adopt the one being clicked.
    this._activeMessage ??= interaction.message;

    if (action.type === 'refresh') {
      await interaction.deferUpdate();
      this.requestEdit(() =>
        frameMessage(this._round ? this.roundContent() : PROMPT)
      );
      return;
    }

    if (getGamemode() === Gamemode.Democracy) {
      await this.handleVote(interaction, action);
      return;
    }

    if (action.type === 'repeat') {
      await interaction.reply({
        content: 'Repeat buttons only work in democracy mode.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    await interaction.deferUpdate();
    Log.info(`${interaction.user.tag} pressed ${action.key}`);
    await getGameboyInstance().pressKey(action.key);
    await saveFrameForGif();
    this.requestEdit(() =>
      frameMessage(
        `**${interaction.user.displayName}** pressed **${action.key}**. ${PROMPT}`
      )
    );
  }

  private async handleVote(
    interaction: ButtonInteraction,
    action: Exclude<ButtonAction, { type: 'refresh' }>
  ): Promise<void> {
    const round = this.ensureRound();
    if (action.type === 'repeat') {
      round.tally.voteRepeat(interaction.user.id, action.repeat);
      const repeat = round.tally.repeatOf(interaction.user.id);
      await interaction.reply({
        content:
          repeat === 1
            ? 'Your vote will press the button once.'
            : `Your vote will press the button ${repeat} times.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    round.tally.voteKey(interaction.user.id, action.key);
    await interaction.deferUpdate();
    this.requestEdit(() => ({ content: this.roundContent() }));
  }

  private ensureRound(): DemocracyRound {
    if (this._round) return this._round;
    const timeout = getConfig().DEMOCRACY_MODE_TIMEOUT;
    const round = { tally: new VoteTally(), endsAt: Date.now() + timeout };
    this._round = round;
    setTimeout(() => {
      this.finishRound(round).catch((error) =>
        Log.error('Failed to finish democracy round', error)
      );
    }, timeout);
    return round;
  }

  private async finishRound(round: DemocracyRound): Promise<void> {
    if (this._round === round) this._round = null;
    const result = round.tally.result();
    if (!result) {
      this.requestEdit(() => frameMessage(PROMPT));
      return;
    }
    const times = result.repeat > 1 ? ` ${result.repeat}x` : '';
    Log.info(
      `Democracy chose ${result.key}${times} with ${result.votes} vote(s)`
    );
    await getGameboyInstance().pressKey(result.key, result.repeat);
    await saveFrameForGif();
    this.requestEdit(() =>
      frameMessage(
        `Democracy chose **${result.key}**${times} (${result.votes}/${round.tally.voterCount} votes). ${
          this._round ? this.roundContent() : PROMPT
        }`
      )
    );
  }

  /** Called when the game mode changes so the repeat row appears or disappears. */
  refresh(): void {
    this.requestEdit(() =>
      frameMessage(this._round ? this.roundContent() : PROMPT)
    );
  }
}

export const frameController = new FrameController();
