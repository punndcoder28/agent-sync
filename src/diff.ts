import path from "node:path";
import fs from "node:fs";
import type { HostDiff, HostId, McpServer, Profile } from "./types.js";
import { mcpEqual } from "./mcp-normalize.js";
import { getAdapter } from "./hosts/index.js";
import { profileSkillsDir } from "./profile.js";
import { listSkills } from "./fsutil.js";

export function diffHost(profile: Profile, host: HostId): HostDiff {
  const adapter = getAdapter(host);
  const items: HostDiff["items"] = [];
  if (!adapter.isPresent()) {
    return {
      host,
      items: [
        {
          kind: "mcp",
          name: "*",
          status: "only_profile",
          detail: "host not installed / config missing",
        },
      ],
    };
  }

  const hostMcp = adapter.readMcp();
  const allMcpNames = new Set([
    ...Object.keys(profile.mcpServers),
    ...Object.keys(hostMcp),
  ]);
  for (const name of [...allMcpNames].sort()) {
    const p = profile.mcpServers[name];
    const h = hostMcp[name];
    if (p && !h) {
      items.push({ kind: "mcp", name, status: "only_profile" });
    } else if (!p && h) {
      items.push({ kind: "mcp", name, status: "only_host" });
    } else if (p && h) {
      items.push({
        kind: "mcp",
        name,
        status: mcpEqual(p, h) ? "same" : "different",
      });
    }
  }

  const profileSkills = listSkills(profileSkillsDir(profile.meta.path));
  const hostSkills = adapter.readSkills();
  const skillNames = new Set([
    ...profileSkills.map((s) => s.name),
    ...hostSkills.map((s) => s.name),
  ]);
  const profileSkillDir = profileSkillsDir(profile.meta.path);

  for (const name of [...skillNames].sort()) {
    const p = profileSkills.find((s) => s.name === name);
    const h = hostSkills.find((s) => s.name === name);
    if (p && !h) {
      items.push({ kind: "skill", name, status: "only_profile" });
    } else if (!p && h) {
      items.push({ kind: "skill", name, status: "only_host" });
    } else if (p && h) {
      // same if host skill is symlink into profile skill dir
      let status: "same" | "different" = "different";
      if (h.symlink && h.target) {
        const resolved = path.resolve(path.dirname(h.path), h.target);
        const expected = path.join(profileSkillDir, name);
        if (resolved === path.resolve(expected) || fs.existsSync(h.path)) {
          try {
            if (fs.realpathSync(h.path) === fs.realpathSync(expected)) {
              status = "same";
            }
          } catch {
            status = "different";
          }
        }
      } else {
        // both real dirs — treat as different (not linked) unless same path
        try {
          if (fs.realpathSync(h.path) === fs.realpathSync(p.path)) status = "same";
        } catch {
          status = "different";
        }
      }
      items.push({ kind: "skill", name, status });
    }
  }

  return { host, items };
}

export function summarizeDiff(diff: HostDiff): {
  same: number;
  different: number;
  onlyProfile: number;
  onlyHost: number;
} {
  let same = 0,
    different = 0,
    onlyProfile = 0,
    onlyHost = 0;
  for (const i of diff.items) {
    if (i.status === "same") same++;
    else if (i.status === "different") different++;
    else if (i.status === "only_profile") onlyProfile++;
    else onlyHost++;
  }
  return { same, different, onlyProfile, onlyHost };
}

export function formatMcpNames(servers: Record<string, McpServer>): string {
  const names = Object.keys(servers).sort();
  return names.length ? names.join(", ") : "(none)";
}
