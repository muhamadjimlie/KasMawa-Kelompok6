const SENSITIVE_KEY =
  /^(password|passwordhash|newpassword|oldpassword|token|secret|authorization|cookie|database_url|kasmawa_session)$/i;

const CONNECTION_STRING = /(postgres(?:ql)?|mysql|mongodb):\/\/[^\s"']+/gi;

function sanitizeString(value: string): string {
  return value.replace(CONNECTION_STRING, '[REDACTED]');
}

export function redact(value: unknown, key?: string): unknown {
  if (key && SENSITIVE_KEY.test(key)) return '[REDACTED]';
  if (typeof value === 'string') return sanitizeString(value);
  if (Array.isArray(value)) return value.map((item) => redact(item));
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, redact(v, k)]),
    );
  }
  return value;
}

export type LogLevel = 'info' | 'warn' | 'error' | 'fatal';

export function log(level: LogLevel, msg: string, extra: Record<string, unknown> = {}): void {
  const line = JSON.stringify(redact({ level, msg, ...extra }));
  if (level === 'error' || level === 'fatal') console.error(line);
  else console.log(line);
}
