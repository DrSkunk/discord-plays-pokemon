/* oxlint-disable no-console */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const levels: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};
let minLevel = levels.info;

function timestamp(): string {
  return new Date().toISOString();
}

export const Log = {
  setLevel(level: LogLevel): void {
    minLevel = levels[level];
  },
  debug(...message: unknown[]): void {
    if (minLevel <= levels.debug) {
      console.debug(
        '\x1b[35m%s',
        timestamp(),
        '- DEBUG -',
        ...message,
        '\x1b[0m'
      );
    }
  },
  info(...message: unknown[]): void {
    if (minLevel <= levels.info) {
      console.info(
        '\x1b[36m%s',
        timestamp(),
        '- INFO -',
        ...message,
        '\x1b[0m'
      );
    }
  },
  warn(...message: unknown[]): void {
    if (minLevel <= levels.warn) {
      console.warn(
        '\x1b[33m%s',
        timestamp(),
        '- WARN -',
        ...message,
        '\x1b[0m'
      );
    }
  },
  error(...message: unknown[]): void {
    console.error(
      '\x1b[31m%s',
      timestamp(),
      '- ERROR -',
      ...message,
      '\x1b[0m'
    );
  },
  log(...message: unknown[]): void {
    console.log(...message);
  },
};
