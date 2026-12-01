import { z } from 'zod';
import { Gamemode } from './enums/Gamemode';

const required = () =>
  z.string({ error: 'is required' }).trim().min(1, 'is required');

const snowflake = required().regex(
  /^\d{17,20}$/,
  'must be a Discord snowflake (17-20 digits)'
);

const emptyToUndefined = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const integer = (min: number, max: number, fallback: number) =>
  z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(min).max(max).default(fallback)
  );

const ConfigSchema = z.object({
  DISCORD_TOKEN: required(),
  DISCORD_GUILD_ID: snowflake,
  DISCORD_CHANNEL_ID: snowflake,
  ROMFILE: required(),
  MODE: z.preprocess(
    (value) =>
      typeof emptyToUndefined(value) === 'string'
        ? (value as string).trim().toUpperCase()
        : undefined,
    z.enum(Gamemode).default(Gamemode.Anarchy)
  ),
  DEMOCRACY_MODE_TIMEOUT: integer(1000, 15 * 60 * 1000, 10000),
  SCALE: integer(1, 6, 3),
  WEB_PORT: integer(0, 65535, 2020),
  WEB_HOST: z.preprocess(
    emptyToUndefined,
    z.string().trim().default('127.0.0.1')
  ),
  WEB_TOKEN: z.preprocess(emptyToUndefined, z.string().min(8).optional()),
  SAVESTATE_INTERVAL: integer(0, 24 * 60, 30),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
});

export type Config = z.infer<typeof ConfigSchema>;

export function parseConfig(env: Record<string, string | undefined>): Config {
  const result = ConfigSchema.safeParse(env);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `- ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${problems}`);
  }
  return result.data;
}

let cached: Config | null = null;

export function loadEnvFile(): void {
  try {
    process.loadEnvFile();
  } catch (error) {
    if (!(
      error instanceof Error &&
      'code' in error &&
      error.code === 'ENOENT'
    )) {
      throw error;
    }
  }
}

export function getConfig(): Config {
  if (!cached) {
    loadEnvFile();
    cached = parseConfig(process.env);
  }
  return cached;
}
