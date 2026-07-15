/** Canonical MCP server definition (host-agnostic). */
export interface McpServer {
  /** stdio command, or omit when using url */
  command?: string;
  args?: string[];
  /** Environment values as stored on this machine. Profile is local by default. */
  env?: Record<string, string>;
  /** HTTP/SSE remote server */
  url?: string;
  headers?: Record<string, string>;
  /** Whether the server is enabled (default true) */
  enabled?: boolean;
  /** Transport hint for hosts that need it (e.g. Claude "stdio" | "http") */
  type?: "stdio" | "http" | "sse";
  /** Host-specific knobs that should not leak into other hosts' semantics */
  hostOptions?: {
    grok?: Record<string, unknown>;
    claude?: Record<string, unknown>;
    codex?: Record<string, unknown>;
  };
}

export type HostId = "grok" | "claude" | "codex";

export const HOST_IDS: HostId[] = ["grok", "claude", "codex"];

export interface ProfileMeta {
  version: 1;
  /** Absolute path to this profile */
  path: string;
  createdAt: string;
  updatedAt: string;
  hosts: HostId[];
}

export interface Profile {
  meta: ProfileMeta;
  /** Server name -> definition */
  mcpServers: Record<string, McpServer>;
  /** Skill names present under profile/skills */
  skills: string[];
}

export interface SkillInfo {
  name: string;
  path: string;
  /** true if path is a symlink */
  symlink: boolean;
  target?: string;
}

export interface HostSnapshot {
  host: HostId;
  present: boolean;
  mcpServers: Record<string, McpServer>;
  skills: SkillInfo[];
  /** Paths the adapter cares about */
  paths: Record<string, string>;
  warnings: string[];
}

export interface DiffItem {
  kind: "mcp" | "skill";
  name: string;
  status: "only_profile" | "only_host" | "different" | "same";
  detail?: string;
}

export interface HostDiff {
  host: HostId;
  items: DiffItem[];
}
