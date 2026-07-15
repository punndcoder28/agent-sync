import fs from "node:fs";
import { hostPaths } from "../paths.js";
import { listSkills, readJsonFile, writeJsonFile } from "../fsutil.js";
import type { HostSnapshot, McpServer } from "../types.js";
import type { HostAdapter } from "./types.js";

function toCanonical(raw: Record<string, unknown>): McpServer {
  const server: McpServer = {};
  if (typeof raw.command === "string") server.command = raw.command;
  if (Array.isArray(raw.args)) server.args = raw.args.map(String);
  if (raw.env && typeof raw.env === "object") {
    server.env = Object.fromEntries(
      Object.entries(raw.env as Record<string, unknown>).map(([k, v]) => [k, String(v)]),
    );
  }
  if (typeof raw.url === "string") server.url = raw.url;
  if (raw.headers && typeof raw.headers === "object") {
    server.headers = Object.fromEntries(
      Object.entries(raw.headers as Record<string, unknown>).map(([k, v]) => [k, String(v)]),
    );
  }
  if (typeof raw.type === "string") {
    const t = raw.type.toLowerCase();
    if (t === "stdio" || t === "http" || t === "sse" || t === "streamable-http") {
      server.type = t === "streamable-http" ? "http" : (t as McpServer["type"]);
    }
  } else if (server.url) {
    server.type = "http";
  } else if (server.command) {
    server.type = "stdio";
  }
  // preserve unknown claude-only keys lightly
  const known = new Set(["command", "args", "env", "url", "headers", "type"]);
  const extra: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (!known.has(k)) extra[k] = v;
  }
  if (Object.keys(extra).length) server.hostOptions = { claude: extra };
  return server;
}

function fromCanonical(s: McpServer): Record<string, unknown> {
  const entry: Record<string, unknown> = { ...(s.hostOptions?.claude ?? {}) };
  if (s.command) entry.command = s.command;
  if (s.args?.length) entry.args = s.args;
  if (s.env && Object.keys(s.env).length) entry.env = s.env;
  if (s.url) entry.url = s.url;
  if (s.headers && Object.keys(s.headers).length) entry.headers = s.headers;
  if (s.url) {
    entry.type = s.type === "sse" ? "sse" : "http";
  } else {
    entry.type = "stdio";
  }
  return entry;
}

export const claudeAdapter: HostAdapter = {
  id: "claude",
  isPresent() {
    const p = hostPaths("claude");
    return fs.existsSync(p.config) || fs.existsSync(p.root);
  },
  snapshot(): HostSnapshot {
    const paths = hostPaths("claude");
    const warnings: string[] = [];
    const present = this.isPresent();
    if (!present) warnings.push("Claude Code config not found (~/.claude.json)");
    return {
      host: "claude",
      present,
      mcpServers: present ? this.readMcp() : {},
      skills: this.readSkills(),
      paths,
      warnings,
    };
  },
  readMcp() {
    const { config } = hostPaths("claude");
    const data = readJsonFile<Record<string, unknown>>(config);
    if (!data) return {};
    const mcp = (data.mcpServers ?? {}) as Record<string, Record<string, unknown>>;
    const out: Record<string, McpServer> = {};
    for (const [name, raw] of Object.entries(mcp)) {
      if (raw && typeof raw === "object") out[name] = toCanonical(raw);
    }
    return out;
  },
  writeMcp(servers, opts) {
    const { config } = hostPaths("claude");
    const data = readJsonFile<Record<string, unknown>>(config) ?? {};
    const mcpServers: Record<string, Record<string, unknown>> = {};
    for (const [name, s] of Object.entries(servers)) {
      mcpServers[name] = fromCanonical(s);
    }
    data.mcpServers = mcpServers;
    if (opts.dryRun) return;
    // Preserve restrictive perms if file already private
    writeJsonFile(config, data, 0o600);
  },
  readSkills() {
    return listSkills(hostPaths("claude").skills);
  },
  skillsDir() {
    return hostPaths("claude").skills;
  },
  backupTargets() {
    return [hostPaths("claude").config];
  },
};
