import { expect, test } from 'bun:test';
import { selfCheck } from '../src/SelfCheck';

test('self-check passes with the bundled assets', async () => {
  await expect(selfCheck()).resolves.toBeUndefined();
});
