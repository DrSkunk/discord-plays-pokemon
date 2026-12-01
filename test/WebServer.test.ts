import { describe, expect, test } from 'bun:test';
import { isTrustedRequest } from '../src/WebServer';

const local = { WEB_HOST: '127.0.0.1', WEB_TOKEN: undefined };

function request(url: string, origin?: string) {
  return new Request(url, { headers: origin ? { origin } : {} });
}

describe('isTrustedRequest', () => {
  test('allows same-origin and non-browser requests', () => {
    expect(isTrustedRequest(request('http://127.0.0.1:2020/ws'), local)).toBe(
      true
    );
    expect(
      isTrustedRequest(
        request('http://localhost:2020/ws', 'http://localhost:2020'),
        local
      )
    ).toBe(true);
  });

  test('rejects WebSockets opened by other websites', () => {
    expect(
      isTrustedRequest(
        request('http://127.0.0.1:2020/ws', 'https://evil.example'),
        local
      )
    ).toBe(false);
    expect(
      isTrustedRequest(request('http://127.0.0.1:2020/ws', 'null'), local)
    ).toBe(false);
  });

  test('rejects rebound host names unless a token is configured', () => {
    const rebound = request(
      'http://evil.example:2020/ws',
      'http://evil.example:2020'
    );
    expect(isTrustedRequest(rebound, local)).toBe(false);
    expect(
      isTrustedRequest(rebound, { ...local, WEB_TOKEN: 'secret-token' })
    ).toBe(true);
  });
});
