import path from "node:path";
import fs from "node:fs";
import { defaultProfileDir, profileLayout } from "../paths.js";
import {
  initProfileDir,
  loadProfile,
  profileSkillsDir,
  saveMcpServers,
  touchMeta,
} from "../profile.js";
import { resolveHosts, getAdapter } from "../hosts/index.js";
import { mergeMcpServer, mcpEqual } from "../mcp-normalize.js";
import { copySkillDir, ensureDir } from "../fsutil.js";
import type { HostId, McpServer } from "../types.js";

export interface PullOptions {
  profileDir?: string;
  hosts?: string[];
  /** Prefer this host when MCP definitions conflict */
  prefer?: string;
  dryRun?: boolean;
}

export async function cmdPull(opts: PullOptions): Promise<void> {
  const profileDir = opts.profileDir ?? defaultProfileDir();
  if (!loadProfile(profileDir)) {
    initProfileDir(profileDir);
  }
  const profile = loadProfile(profileDir)!;
  const hosts = resolveHosts(opts.hosts) as HostId[];
  const prefer = (opts.prefer as HostId | undefined) ?? hosts[0];
  const dryRun = !!opts.dryRun;

  // Merge MCP: start from profile, then each host.
  // Prefer host wins full definition when it has the server; otherwise first host wins,
  // later hosts only fill missing env keys.
  const merged: Record<string, McpServer> = { ...profile.mcpServers };
  const sources: Record<string, HostId[]> = {};
  const conflicts: string[] = [];

  for (const host of hosts) {
    const adapter = getAdapter(host);
    if (!adapter.isPresent()) {
      console.log(`skip ${host}: not installed`);
      continue;
    }
    const mcp = adapter.readMcp();
    console.log(`${host}: found ${Object.keys(mcp).length} MCP server(s)`);
    for (const [name, server] of Object.entries(mcp)) {
      sources[name] = [...(sources[name] ?? []), host];
      if (merged[name] && !mcpEqual(merged[name], server)) {
        conflicts.push(
          `${name}: ${host} differs from current profile merge (winner: --prefer ${prefer} if present, else first host). Inspect with: agent-sync status -v`,
        );
      }
      if (host === prefer) {
        merged[name] = mergeMcpServer(merged[name], server);
      } else if (!merged[name]) {
        merged[name] = structuredClone(server);
      } else {
        // fill missing env keys / fields without clobbering existing
        merged[name] = mergeMcpServer(server, merged[name]);
      }
    }

    // Skills: copy into profile if not already present
    const skills = adapter.readSkills();
    const destRoot = profileSkillsDir(profileDir);
    ensureDir(destRoot);
    for (const skill of skills) {
      const dest = path.join(destRoot, skill.name);
      if (fs.existsSync(dest)) {
        console.log(`  skill ${skill.name}: already in profile (skip)`);
        continue;
      }
      console.log(`  skill ${skill.name}: import from ${host}`);
      if (!dryRun) {
        // resolve real path if symlink
        let src = skill.path;
        try {
          src = fs.realpathSync(skill.path);
        } catch {
          /* use as-is */
        }
        copySkillDir(src, dest);
      }
    }
  }

  // Re-apply prefer host fully for conflict clarity
  const preferAdapter = getAdapter(prefer);
  if (preferAdapter.isPresent()) {
    for (const [name, server] of Object.entries(preferAdapter.readMcp())) {
      merged[name] = mergeMcpServer(merged[name], server);
    }
  }

  console.log("");
  console.log(`MCP servers in profile after pull: ${Object.keys(merged).sort().join(", ") || "(none)"}`);
  for (const [name, srcs] of Object.entries(sources)) {
    console.log(`  ${name}: seen on ${srcs.join(", ")}`);
  }
  if (conflicts.length) {
    console.log("\nConflicts (definitions differ between hosts):");
    for (const c of [...new Set(conflicts)]) {
      console.log(`  ⚠ ${c}`);
    }
  }

  if (dryRun) {
    console.log("\nDry run — profile not written.");
    return;
  }

  saveMcpServers(profileDir, merged);
  touchMeta(profileDir);
  console.log(`\nWrote ${profileLayout(profileDir).mcp}`);
  console.log("Run: agent-sync status");
}
