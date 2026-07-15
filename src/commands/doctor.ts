import fs from "node:fs";
import { defaultProfileDir } from "../paths.js";
import { loadProfile } from "../profile.js";
import { resolveHosts, getAdapter } from "../hosts/index.js";
import { isSensitiveKey } from "../redact.js";
import type { HostId } from "../types.js";

export interface DoctorOptions {
  profileDir?: string;
  hosts?: string[];
}

export async function cmdDoctor(opts: DoctorOptions): Promise<void> {
  const profileDir = opts.profileDir ?? defaultProfileDir();
  const profile = loadProfile(profileDir);
  let issues = 0;

  console.log("agent-sync doctor\n");

  if (!profile) {
    console.log(`✗ No profile at ${profileDir}`);
    console.log("  Fix: agent-sync init");
    process.exitCode = 1;
    return;
  }
  console.log(`✓ Profile: ${profileDir}`);

  const mcpPath = `${profileDir}/mcp/servers.json`;
  if (fs.existsSync(mcpPath)) {
    try {
      const st = fs.statSync(mcpPath);
      const mode = st.mode & 0o777;
      if (mode & 0o077) {
        console.log(`⚠ mcp/servers.json permissions are ${mode.toString(8)} (group/other readable)`);
        console.log("  Fix: chmod 600 " + mcpPath);
        issues++;
      } else {
        console.log("✓ mcp/servers.json permissions look private");
      }
    } catch {
      /* ignore */
    }
  }

  // Check for env values stored in profile (informational — expected for local profile)
  let secretFields = 0;
  for (const [name, server] of Object.entries(profile.mcpServers)) {
    for (const key of Object.keys(server.env ?? {})) {
      if (isSensitiveKey(key)) secretFields++;
    }
    if (!server.command && !server.url) {
      console.log(`✗ MCP "${name}" has neither command nor url`);
      issues++;
    }
    if (server.command && !server.command.includes("/") && server.command !== "npx" && server.command !== "uvx" && server.command !== "docker") {
      // bare command — ok if on PATH
    }
    if (server.command?.startsWith("/") && !fs.existsSync(server.command)) {
      console.log(`⚠ MCP "${name}" command path not found: ${server.command}`);
      issues++;
    }
  }
  if (secretFields > 0) {
    console.log(
      `ℹ Profile stores ${secretFields} sensitive-looking env key(s) in mcp/servers.json`,
    );
    console.log("  This file is local (mode 600). Do not commit it to git.");
  }

  const hosts = resolveHosts(opts.hosts) as HostId[];
  for (const host of hosts) {
    const adapter = getAdapter(host);
    if (!adapter.isPresent()) {
      console.log(`⚠ ${host}: not installed (will be skipped on push/pull)`);
      continue;
    }
    console.log(`✓ ${host}: found`);
    const snap = adapter.snapshot();
    console.log(`    MCP: ${Object.keys(snap.mcpServers).join(", ") || "(none)"}`);
    console.log(`    skills: ${snap.skills.map((s) => s.name).join(", ") || "(none)"}`);
  }

  console.log("");
  if (issues === 0) {
    console.log("No blocking issues.");
  } else {
    console.log(`${issues} issue(s) found.`);
    process.exitCode = 1;
  }
}
