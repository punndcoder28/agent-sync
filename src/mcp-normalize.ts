import type { McpServer } from "./types.js";
import { stableStringify } from "./fsutil.js";

/** Normalize for comparison (ignore hostOptions by default). */
export function normalizeMcpForCompare(
  server: McpServer,
  opts: { includeHostOptions?: boolean } = {},
): string {
  const copy: McpServer = {
    command: server.command,
    args: server.args?.length ? [...server.args] : undefined,
    env: server.env && Object.keys(server.env).length ? { ...server.env } : undefined,
    url: server.url,
    headers:
      server.headers && Object.keys(server.headers).length
        ? { ...server.headers }
        : undefined,
    enabled: server.enabled === false ? false : undefined,
    type: server.type,
  };
  if (opts.includeHostOptions && server.hostOptions) {
    copy.hostOptions = server.hostOptions;
  }
  // Drop undefined keys via JSON
  return stableStringify(JSON.parse(JSON.stringify(copy)));
}

export function mcpEqual(a: McpServer, b: McpServer): boolean {
  return normalizeMcpForCompare(a) === normalizeMcpForCompare(b);
}

/** Merge server definitions; later wins for scalar fields, env keys union with later overwrite. */
export function mergeMcpServer(base: McpServer | undefined, incoming: McpServer): McpServer {
  if (!base) return structuredClone(incoming);
  const env = { ...(base.env ?? {}), ...(incoming.env ?? {}) };
  const hostOptions = {
    ...(base.hostOptions ?? {}),
    ...(incoming.hostOptions ?? {}),
    grok: { ...(base.hostOptions?.grok ?? {}), ...(incoming.hostOptions?.grok ?? {}) },
    claude: { ...(base.hostOptions?.claude ?? {}), ...(incoming.hostOptions?.claude ?? {}) },
    codex: { ...(base.hostOptions?.codex ?? {}), ...(incoming.hostOptions?.codex ?? {}) },
  };
  // Clean empty host option buckets
  for (const k of ["grok", "claude", "codex"] as const) {
    if (hostOptions[k] && Object.keys(hostOptions[k]!).length === 0) {
      delete hostOptions[k];
    }
  }
  const merged: McpServer = {
    ...base,
    ...incoming,
    env: Object.keys(env).length ? env : undefined,
    hostOptions: Object.keys(hostOptions).length ? hostOptions : undefined,
  };
  return merged;
}
