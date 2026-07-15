import fs from "node:fs";
import path from "node:path";
import { profileLayout } from "./paths.js";
import { ensureDir, listSkills, readJsonFile, writeJsonFile } from "./fsutil.js";
import type { HostId, McpServer, Profile, ProfileMeta } from "./types.js";
import { HOST_IDS } from "./types.js";

export function loadProfile(profileDir: string): Profile | null {
  const layout = profileLayout(profileDir);
  if (!fs.existsSync(layout.meta) && !fs.existsSync(layout.mcp)) {
    return null;
  }
  const meta =
    readJsonFile<ProfileMeta>(layout.meta) ??
    ({
      version: 1,
      path: profileDir,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      hosts: [...HOST_IDS],
    } satisfies ProfileMeta);

  const mcpServers =
    readJsonFile<Record<string, McpServer>>(layout.mcp) ?? {};
  const skills = listSkills(layout.skills).map((s) => s.name);

  return {
    meta: { ...meta, path: profileDir },
    mcpServers,
    skills,
  };
}

export function initProfileDir(profileDir: string, hosts: HostId[] = [...HOST_IDS]): Profile {
  const layout = profileLayout(profileDir);
  ensureDir(layout.root);
  ensureDir(path.dirname(layout.mcp));
  ensureDir(layout.skills);
  ensureDir(layout.backups);

  const now = new Date().toISOString();
  const existing = loadProfile(profileDir);
  const meta: ProfileMeta = {
    version: 1,
    path: profileDir,
    createdAt: existing?.meta.createdAt ?? now,
    updatedAt: now,
    hosts,
  };

  if (!fs.existsSync(layout.mcp)) {
    writeJsonFile(layout.mcp, existing?.mcpServers ?? {}, 0o600);
  }
  writeJsonFile(layout.meta, meta, 0o644);

  return loadProfile(profileDir)!;
}

export function saveMcpServers(
  profileDir: string,
  servers: Record<string, McpServer>,
): void {
  const layout = profileLayout(profileDir);
  ensureDir(path.dirname(layout.mcp));
  writeJsonFile(layout.mcp, servers, 0o600);
  touchMeta(profileDir);
}

export function touchMeta(profileDir: string): void {
  const layout = profileLayout(profileDir);
  const profile = loadProfile(profileDir);
  if (!profile) return;
  profile.meta.updatedAt = new Date().toISOString();
  profile.meta.path = profileDir;
  writeJsonFile(layout.meta, profile.meta, 0o644);
}

export function profileSkillsDir(profileDir: string): string {
  return profileLayout(profileDir).skills;
}

export function profileBackupsDir(profileDir: string): string {
  return profileLayout(profileDir).backups;
}
