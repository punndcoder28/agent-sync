import path from "node:path";
import fs from "node:fs";
import { defaultProfileDir } from "../paths.js";
import { loadProfile, profileBackupsDir, profileSkillsDir } from "../profile.js";
import { resolveHosts, getAdapter } from "../hosts/index.js";
import { backupPath } from "../backup.js";
import { ensureDir, ensureSymlink, listSkills } from "../fsutil.js";
import type { HostId } from "../types.js";

export interface PushOptions {
  profileDir?: string;
  hosts?: string[];
  dryRun?: boolean;
  /** Replace host MCP set entirely with profile (default true) */
  replaceMcp?: boolean;
}

export async function cmdPush(opts: PushOptions): Promise<void> {
  const profileDir = opts.profileDir ?? defaultProfileDir();
  const profile = loadProfile(profileDir);
  if (!profile) {
    console.error(`No profile at ${profileDir}. Run: agent-sync init && agent-sync pull`);
    process.exitCode = 1;
    return;
  }

  const hosts = resolveHosts(opts.hosts) as HostId[];
  const dryRun = !!opts.dryRun;
  const skills = listSkills(profileSkillsDir(profileDir));
  const backupRoot = profileBackupsDir(profileDir);

  console.log(`Profile: ${profileDir}`);
  console.log(`MCP servers: ${Object.keys(profile.mcpServers).sort().join(", ") || "(none)"}`);
  console.log(`Skills: ${skills.map((s) => s.name).join(", ") || "(none)"}`);
  console.log(dryRun ? "Mode: dry-run\n" : "Mode: apply\n");

  for (const host of hosts) {
    const adapter = getAdapter(host);
    console.log(`── ${host} ──`);
    if (!adapter.isPresent()) {
      console.log("  skip: host not installed");
      continue;
    }

    if (!dryRun) {
      for (const target of adapter.backupTargets()) {
        const b = backupPath(backupRoot, host, target);
        if (b) console.log(`  backup: ${b}`);
      }
    }

    // MCP
    console.log(`  MCP: write ${Object.keys(profile.mcpServers).length} server(s)`);
    adapter.writeMcp(profile.mcpServers, { dryRun });

    // Skills via symlink into host skills dir
    const skillsDir = adapter.skillsDir();
    if (!dryRun) ensureDir(skillsDir);
    for (const skill of skills) {
      const dest = path.join(skillsDir, skill.name);
      console.log(`  skill: link ${skill.name} -> profile`);
      if (!dryRun) {
        ensureSymlink(skill.path, dest);
      }
    }

    console.log(dryRun ? "  (dry-run, not written)" : "  done");
    console.log("");
  }

  if (!dryRun) {
    console.log("Push complete. Restart CLIs if MCP server lists were already loaded.");
  }
}
