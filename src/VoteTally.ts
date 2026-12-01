import type { GameKey } from './enums/GameKey';

export const REPEAT_OPTIONS = [2, 3, 4, 5] as const;

export type VoteResult = { key: GameKey; repeat: number; votes: number };

type Ballot = { key?: GameKey; repeat: number };

/**
 * Collects democracy votes. Every user has one ballot: their latest key and repeat choice count.
 * The key with the most votes wins; ties go to the key that was voted for first.
 * The repeat count is the most common choice among the winning key's voters (ties go to the lower count).
 */
export class VoteTally {
  private _ballots = new Map<string, Ballot>();
  private _firstVoteOrder: GameKey[] = [];

  voteKey(userId: string, key: GameKey): void {
    const ballot = this._ballots.get(userId) ?? { repeat: 1 };
    ballot.key = key;
    this._ballots.set(userId, ballot);
    if (!this._firstVoteOrder.includes(key)) {
      this._firstVoteOrder.push(key);
    }
  }

  voteRepeat(userId: string, repeat: number): void {
    const ballot = this._ballots.get(userId) ?? { repeat: 1 };
    ballot.repeat = ballot.repeat === repeat ? 1 : repeat;
    this._ballots.set(userId, ballot);
  }

  repeatOf(userId: string): number {
    return this._ballots.get(userId)?.repeat ?? 1;
  }

  get voterCount(): number {
    return [...this._ballots.values()].filter((ballot) => ballot.key).length;
  }

  counts(): Map<GameKey, number> {
    const counts = new Map<GameKey, number>();
    for (const key of this._firstVoteOrder) counts.set(key, 0);
    for (const { key } of this._ballots.values()) {
      if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    for (const [key, count] of counts) {
      if (count === 0) counts.delete(key);
    }
    return counts;
  }

  result(): VoteResult | null {
    let winner: { key: GameKey; votes: number } | null = null;
    for (const [key, votes] of this.counts()) {
      if (!winner || votes > winner.votes) winner = { key, votes };
    }
    if (!winner) return null;

    const repeats = new Map<number, number>();
    for (const ballot of this._ballots.values()) {
      if (ballot.key === winner.key) {
        repeats.set(ballot.repeat, (repeats.get(ballot.repeat) ?? 0) + 1);
      }
    }
    let repeat = 1;
    let repeatVotes = 0;
    for (const [value, votes] of [...repeats].sort(([a], [b]) => a - b)) {
      if (votes > repeatVotes) {
        repeat = value;
        repeatVotes = votes;
      }
    }
    return { key: winner.key, repeat, votes: winner.votes };
  }

  summary(): string {
    const counts = [...this.counts()].sort(([, a], [, b]) => b - a);
    if (counts.length === 0) return 'No votes yet.';
    return counts
      .map(
        ([key, votes]) => `**${key}** ${votes} vote${votes === 1 ? '' : 's'}`
      )
      .join(' · ');
  }
}
