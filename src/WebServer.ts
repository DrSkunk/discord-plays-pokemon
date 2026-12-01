import { timingSafeEqual } from 'node:crypto';
import type { Server, ServerWebSocket } from 'bun';
import { z } from 'zod';
import type { Config } from './Config';
import { WEB_FRAME_INTERVAL_MS } from './Constants';
import { AssetPaths } from './EmbeddedAssets';
import { GameKeys } from './enums/GameKey';
import { getGameboyInstance } from './GameboyClient';
import { Log } from './Log';
import { UserError } from './UserError';

const FRAMES_TOPIC = 'frames';

const SocketMessage = z.discriminatedUnion('command', [
  z.object({ command: z.literal('saveState') }),
  z.object({ command: z.literal('loadState'), name: z.string().min(1) }),
  z.object({ command: z.literal('getStates') }),
  z.object({ command: z.literal('pressKey'), key: z.enum(GameKeys) }),
  z.object({ command: z.literal('fastText') }),
]);

function tokenMatches(
  expected: string | undefined,
  given: string | null
): boolean {
  if (!expected) return true;
  if (!given) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

const LOOPBACK_HOSTS = ['127.0.0.1', 'localhost', '::1', '[::1]'];

/**
 * Browsers let any website open WebSockets to localhost, so reject
 * cross-origin requests. Without a token, also require a known Host header
 * to block DNS rebinding.
 */
export function isTrustedRequest(
  request: Request,
  config: Pick<Config, 'WEB_HOST' | 'WEB_TOKEN'>
): boolean {
  const url = new URL(request.url);
  const origin = request.headers.get('origin');
  if (origin !== null) {
    try {
      if (new URL(origin).host !== url.host) return false;
    } catch {
      return false;
    }
  }
  if (config.WEB_TOKEN) return true;
  return [...LOOPBACK_HOSTS, config.WEB_HOST].includes(url.hostname);
}

async function handleMessage(
  ws: ServerWebSocket,
  raw: string | Buffer
): Promise<void> {
  let json: unknown;
  try {
    json = JSON.parse(raw.toString());
  } catch {
    Log.warn('Web UI sent invalid JSON');
    return;
  }
  const parsed = SocketMessage.safeParse(json);
  if (!parsed.success) {
    Log.warn('Web UI sent an invalid command');
    return;
  }
  const message = parsed.data;
  const gameboy = getGameboyInstance();
  Log.debug('Web UI command', message.command);
  try {
    switch (message.command) {
      case 'saveState':
        await gameboy.newSaveState();
        break;
      case 'loadState':
        await gameboy.loadSaveState(message.name);
        break;
      case 'getStates':
        ws.send(
          JSON.stringify({
            command: 'saveStates',
            saveStates: await gameboy.getSaveStates(),
          })
        );
        break;
      case 'pressKey':
        await gameboy.pressKey(message.key);
        break;
      case 'fastText':
        gameboy.setFastRead();
        break;
    }
  } catch (error) {
    if (error instanceof UserError) {
      Log.warn(error.message);
    } else {
      Log.error('Web UI command failed', error);
    }
  }
}

export type WebServer = { stop(): void; url: URL };

export function startWebServer(
  config: Pick<Config, 'WEB_PORT' | 'WEB_HOST' | 'WEB_TOKEN'>
): WebServer {
  const loopback = LOOPBACK_HOSTS.includes(config.WEB_HOST);
  if (!loopback && !config.WEB_TOKEN) {
    Log.warn(
      'The web UI is not bound to localhost and WEB_TOKEN is not set; anyone who can reach it can control the game.'
    );
  }

  const server: Server<undefined> = Bun.serve({
    hostname: config.WEB_HOST,
    port: config.WEB_PORT,
    fetch(request, srv) {
      const url = new URL(request.url);
      if (!isTrustedRequest(request, config)) {
        return new Response('Forbidden', { status: 403 });
      }
      if (!tokenMatches(config.WEB_TOKEN, url.searchParams.get('token'))) {
        return new Response('Unauthorized', { status: 401 });
      }
      if (url.pathname === '/ws') {
        return srv.upgrade(request)
          ? undefined
          : new Response('Expected a WebSocket upgrade', { status: 400 });
      }
      if (url.pathname === '/') {
        return new Response(Bun.file(AssetPaths.webIndex), {
          headers: { 'content-type': 'text/html; charset=utf-8' },
        });
      }
      return new Response('Not found', { status: 404 });
    },
    websocket: {
      open(ws) {
        ws.subscribe(FRAMES_TOPIC);
      },
      message(ws, raw) {
        void handleMessage(ws, raw);
      },
    },
  });

  const timer = setInterval(() => {
    if (server.subscriberCount(FRAMES_TOPIC) === 0) return;
    const imageString = getGameboyInstance().getFrame(1).toString('base64');
    server.publish(
      FRAMES_TOPIC,
      JSON.stringify({ command: 'frame', imageString })
    );
  }, WEB_FRAME_INTERVAL_MS);

  Log.info(`Web UI available at ${server.url}`);
  return {
    url: server.url,
    stop() {
      clearInterval(timer);
      server.stop(true);
    },
  };
}
