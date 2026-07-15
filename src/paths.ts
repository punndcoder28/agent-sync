import os from "node:os";
import path from "node:path";
import type { HostId } from "./types.js";

export function home(): string {
  return os.homedir();
}

export function defaultProfileDir(): string {
  if (process.env.AGENT_PROFILE) {
    return path.resolve(process.env.AGENT_PROFILE);
  }
  return path.join(home(), ".agent-profile");
}

export function hostPaths(host: HostId): Record<string, string> {
  const h = home();
  switch (host) {
    case "grok":
      return {
        config: path.join(h, ".grok", "config.toml"),
        skills: path.join(h, ".grok", "skills"),
        root: path.join(h, ".grok"),
      };
    case "claude":
      return {
        config: path.join(h, ".claude.json"),
        skills: path.join(h, ".claude", "skills"),
        root: path.join(h, ".claude"),
        settings: path.join(h, ".claude", "settings.json"),
      };
    case "codex":
      return {
        config: path.join(h, ".codex", "config.toml"),
        skills: path.join(h, ".codex", "skills"),
        root: path.join(h, ".codex"),
      };
  }
}

export function profileLayout(profileDir: string) {
  return {
    root: profileDir,
    meta: path.join(profileDir, "profile.json"),
    mcp: path.join(profileDir, "mcp", "servers.json"),
    skills: path.join(profileDir, "skills"),
    backups: path.join(profileDir, "backups"),
  };
}
