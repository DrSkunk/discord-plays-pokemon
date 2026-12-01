import { expect, test } from 'bun:test';
import { VoteTally } from '../src/VoteTally';

test('returns null without votes', () => {
  expect(new VoteTally().result()).toBeNull();
});

test('counts one vote per user, latest choice wins', () => {
  const tally = new VoteTally();
  tally.voteKey('alice', 'UP');
  tally.voteKey('alice', 'DOWN');
  tally.voteKey('bob', 'UP');
  tally.voteKey('carol', 'DOWN');
  expect(tally.result()).toEqual({ key: 'DOWN', repeat: 1, votes: 2 });
  expect(tally.voterCount).toBe(3);
});

test('breaks ties in favour of the key voted for first', () => {
  const tally = new VoteTally();
  tally.voteKey('alice', 'B');
  tally.voteKey('bob', 'A');
  expect(tally.result()?.key).toBe('B');
});

test('uses the most popular repeat among the winning voters', () => {
  const tally = new VoteTally();
  tally.voteRepeat('alice', 3);
  tally.voteKey('alice', 'RIGHT');
  tally.voteKey('bob', 'RIGHT');
  tally.voteRepeat('bob', 3);
  tally.voteKey('carol', 'RIGHT');
  tally.voteRepeat('dave', 5);
  tally.voteKey('dave', 'LEFT');
  expect(tally.result()).toEqual({ key: 'RIGHT', repeat: 3, votes: 3 });
});

test('choosing the same repeat again toggles it off', () => {
  const tally = new VoteTally();
  tally.voteRepeat('alice', 4);
  tally.voteRepeat('alice', 4);
  expect(tally.repeatOf('alice')).toBe(1);
});
