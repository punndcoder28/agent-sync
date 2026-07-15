/**
 * Display-time redaction only. Does not change files on disk.
 *
 * Sensitive values may exist in local host configs and in the local profile.
 * This module exists so status/logs never print secrets.
 */

const SENSITIVE_KEY =
  /pass(word)?|secret|token|api[_-]?key|auth|credential|connection[_-]?string|private[_-]?key|access[_-]?key/i;

const SENSITIVE_VALUE =
  /^(mongodb(\+srv)?:\/\/|postgres(ql)?:\/\/|mysql:\/\/|redis:\/\/|https?:\/\/[^@\s]+@)/i;

export function isSensitiveKey(key: string): boolean {
  return SENSITIVE_KEY.test(key);
}

export function redactValue(key: string, value: unknown): unknown {
  if (value == null) return value;
  if (typeof value === "string") {
    if (isSensitiveKey(key) || SENSITIVE_VALUE.test(value)) {
      if (value.length <= 4) return "***";
      return `***REDACTED*** (len=${value.length})`;
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((v, i) => redactValue(String(i), v));
  }
  if (typeof value === "object") {
    return redactObject(value as Record<string, unknown>);
  }
  return value;
}

export function redactObject<T extends Record<string, unknown>>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    out[k] = redactValue(k, v);
  }
  return out as T;
}

export function redactMcpServers(
  servers: Record<string, object>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [name, server] of Object.entries(servers)) {
    out[name] = redactObject({ ...(server as Record<string, unknown>) });
  }
  return out;
}
