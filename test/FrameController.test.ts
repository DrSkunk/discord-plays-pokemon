import { expect, test } from 'bun:test';
import { parseButtonId } from '../src/FrameController';

test('parses button ids and rejects unknown ones', () => {
  expect(parseButtonId('pokemon:key:UP')).toEqual({ type: 'key', key: 'UP' });
  expect(parseButtonId('pokemon:repeat:3')).toEqual({
    type: 'repeat',
    repeat: 3,
  });
  expect(parseButtonId('pokemon:refresh')).toEqual({ type: 'refresh' });
  expect(parseButtonId('pokemon:key:TURBO')).toBeNull();
  expect(parseButtonId('pokemon:repeat:9')).toBeNull();
  expect(parseButtonId('other:key:UP')).toBeNull();
});
