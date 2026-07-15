import { defaultProfileDir } from "../paths.js";
import { loadProfile } from "../profile.js";
import { resolveHosts, getAdapter } from "../hosts/index.js";
import { diffHost, formatMcpNames, summarizeDiff } from "../diff.js";
import { redactMcpServers } from "../redact.js";
import type { HostId } from "../types.js";

export interface StatusOptions {
  profileDir?: string;
  hosts?: string[];
  json?: boolean;
  /** Show MCP details (values redacted) */
  verbose?: boolean;
}

export async function cmdStatus(opts: StatusOptions): Promise<void> {
  const profileDir = opts.profileDir ?? defaultProfileDir();
  const profile = loadProfile(profileDir);
  if (!profile) {
    console.error(`No profile at ${profileDir}. Run: agent-sync init`);
    process.exitCode = 1;
    return;
  }

  const hosts = resolveHosts(opts.hosts) as HostId[];

  if (opts.json) {
    const payload = {
      profile: profileDir,
      skills: profile.skills,
      mcpServers: redactMcpServers(profile.mcpServers),
      hosts: hosts.map((h) => {
        const d = diffHost(profile, h);
        return {
          host: h,
          present: getAdapter(h).isPresent(),
          summary: summarizeDiff(d),
          items: d.items,
        };
      }),
    };
    console.log(JSON.stringify(payload, null, 2));
    return;
  }

  console.log(`Profile: ${profileDir}`);
  console.log(`Updated: ${profile.meta.updatedAt}`);
  console.log(`Skills:  ${profile.skills.length ? profile.skills.join(", ") : "(none)"}`);
  console.log(`MCP:     ${formatMcpNames(profile.mcpServers)}`);
  if (opts.verbose) {
    console.log("MCP (redacted):");
    console.log(JSON.stringify(redactMcpServers(profile.mcpServers), null, 2));
  }
  console.log("");

  let drift = 0;
  for (const host of hosts) {
    const adapter = getAdapter(host);
    const d = diffHost(profile, host);
    const s = summarizeDiff(d);
    const label = adapter.isPresent() ? host : `${host} (missing)`;
    console.log(`── ${label} ──`);
    console.log(
      `  same=${s.same}  different=${s.different}  only_profile=${s.onlyProfile}  only_host=${s.onlyHost}`,
    );
    for (const item of d.items) {
      if (item.status === "same") continue;
      drift++;
      const icon =
        item.status === "only_profile"
          ? "→"
          : item.status === "only_host"
            ? "←"
            : "≠";
      console.log(`  ${icon} [${item.kind}] ${item.name} (${item.status})${item.detail ? " — " + item.detail : ""}`);
    }
    if (s.same && !s.different && !s.onlyProfile && !s.onlyHost) {
      console.log("  (in sync)");
    }
    console.log("");
  }

  console.log("Legend: → only in profile (push will add)  ← only on host (pull will import)  ≠ differs");
  if (drift > 0) {
    process.exitCode = 2;
  }
}
