import fs from "node:fs";
import { parse, stringify } from "smol-toml";
import { hostPaths } from "../paths.js";
import { listSkills } from "../fsutil.js";
import type { HostSnapshot, McpServer } from "../types.js";
import type { HostAdapter } from "./types.js";

function loadToml(file: string): Record<string, unknown> {
  if (!fs.existsSync(file)) return {};
  const text = fs.readFileSync(file, "utf8");
  return parse(text) as Record<string, unknown>;
}

function writeToml(file: string, data: Record<string, unknown>): void {
  const text = stringify(data) + "\n";
  const tmp = `${file}.tmp.${process.pid}`;
  fs.writeFileSync(tmp, text, { mode: 0o600 });
  fs.renameSync(tmp, file);
}

function extractMcp(data: Record<string, unknown>): Record<string, McpServer> {
  const out: Record<string, McpServer> = {};
  // smol-toml may nest [mcp_servers.name] as data.mcp_servers[name]
  const block = data.mcp_servers;
  if (!block || typeof block !== "object") return out;
  for (const [name, raw] of Object.entries(block as Record<string, unknown>)) {
    if (!raw || typeof raw !== "object") continue;
    const r = raw as Record<string, unknown>;
    const server: McpServer = {};
    if (typeof r.command === "string") server.command = r.command;
    if (Array.isArray(r.args)) server.args = r.args.map(String);
    if (r.env && typeof r.env === "object") {
      server.env = Object.fromEntries(
        Object.entries(r.env as Record<string, unknown>).map(([k, v]) => [k, String(v)]),
      );
    }
    if (typeof r.url === "string") server.url = r.url;
    if (r.headers && typeof r.headers === "object") {
      server.headers = Object.fromEntries(
        Object.entries(r.headers as Record<string, unknown>).map(([k, v]) => [k, String(v)]),
      );
    }
    if (typeof r.enabled === "boolean") server.enabled = r.enabled;
    if (server.url) server.type = "http";
    else if (server.command) server.type = "stdio";

    const hostOpts: Record<string, unknown> = {};
    for (const key of [
      "startup_timeout_sec",
      "tool_timeout_sec",
      "tool_timeouts",
    ]) {
      if (key in r) hostOpts[key] = r[key];
    }
    if (Object.keys(hostOpts).length) {
      server.hostOptions = { grok: hostOpts };
    }
    out[name] = server;
  }
  return out;
}

function applyMcp(
  data: Record<string, unknown>,
  servers: Record<string, McpServer>,
): Record<string, unknown> {
  const mcp_servers: Record<string, Record<string, unknown>> = {};
  for (const [name, s] of Object.entries(servers)) {
    const entry: Record<string, unknown> = {};
    if (s.command) entry.command = s.command;
    if (s.args?.length) entry.args = s.args;
    if (s.env && Object.keys(s.env).length) entry.env = s.env;
    if (s.url) entry.url = s.url;
    if (s.headers && Object.keys(s.headers).length) entry.headers = s.headers;
    if (s.enabled === false) entry.enabled = false;
    else entry.enabled = s.enabled ?? true;
    const grokOpts = s.hostOptions?.grok ?? {};
    Object.assign(entry, grokOpts);
    mcp_servers[name] = entry;
  }
  return { ...data, mcp_servers };
}

export const grokAdapter: HostAdapter = {
  id: "grok",
  isPresent() {
    const p = hostPaths("grok");
    return fs.existsSync(p.root) || fs.existsSync(p.config);
  },
  snapshot(): HostSnapshot {
    const paths = hostPaths("grok");
    const warnings: string[] = [];
    const present = this.isPresent();
    if (!present) warnings.push("Grok config/root not found");
    return {
      host: "grok",
      present,
      mcpServers: present ? this.readMcp() : {},
      skills: present ? this.readSkills() : [],
      paths,
      warnings,
    };
  },
  readMcp() {
    const { config } = hostPaths("grok");
    return extractMcp(loadToml(config));
  },
  writeMcp(servers, opts) {
    const { config } = hostPaths("grok");
    const data = loadToml(config);
    const next = applyMcp(data, servers);
    if (opts.dryRun) return;
    writeToml(config, next);
  },
  readSkills() {
    return listSkills(hostPaths("grok").skills);
  },
  skillsDir() {
    return hostPaths("grok").skills;
  },
  backupTargets() {
    return [hostPaths("grok").config];
  },
};
