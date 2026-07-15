import { defaultProfileDir } from "../paths.js";
import { initProfileDir, loadProfile } from "../profile.js";
import { resolveHosts } from "../hosts/index.js";
import type { HostId } from "../types.js";

export interface InitOptions {
  profileDir?: string;
  hosts?: string[];
  pull?: boolean;
}

export async function cmdInit(opts: InitOptions): Promise<void> {
  const profileDir = opts.profileDir ?? defaultProfileDir();
  const hosts = resolveHosts(opts.hosts) as HostId[];
  const existing = loadProfile(profileDir);
  const profile = initProfileDir(profileDir, hosts);

  if (existing) {
    console.log(`Profile already exists at ${profileDir}`);
  } else {
    console.log(`Initialized profile at ${profileDir}`);
  }
  console.log(`Hosts: ${profile.meta.hosts.join(", ")}`);
  console.log(`Skills dir: ${profileDir}/skills`);
  console.log(`MCP file:   ${profileDir}/mcp/servers.json  (mode 600)`);
  console.log("");
  console.log("Next:");
  console.log("  agent-sync pull     # import MCP + skills from hosts into profile");
  console.log("  agent-sync status   # see drift between profile and hosts");
  console.log("  agent-sync push     # project profile out to all hosts");
}
