import type { HostId, HostSnapshot, McpServer, SkillInfo } from "../types.js";

export interface HostAdapter {
  id: HostId;
  /** Whether the host looks installed (config or root dir exists) */
  isPresent(): boolean;
  snapshot(): HostSnapshot;
  /** Read MCP servers currently configured on the host */
  readMcp(): Record<string, McpServer>;
  /**
   * Write MCP servers to the host config.
   * Merges into existing file; does not remove unrelated settings.
   * Only replaces the managed MCP map (full replace of mcp server set from profile).
   */
  writeMcp(servers: Record<string, McpServer>, opts: { dryRun: boolean }): void;
  readSkills(): SkillInfo[];
  skillsDir(): string;
  /** Paths that should be backed up before write */
  backupTargets(): string[];
}
