import fs from "node:fs";
import { parse, stringify } from "smol-toml";
import { hostPaths } from "../paths.js";
import { listSkills } from "../fsutil.js";
import type { HostSnapshot, McpServer } from "../types.js";
import type { HostAdapter } from "./types.js";

function loadToml(file: string): Record<string, unknown> {
  if (!fs.existsSync(file)) return {};
  return parse(fs.readFileSync(file, "utf8")) as Record<string, unknown>;
}

function writeToml(file: string, data: Record<string, unknown>): void {
  const text = stringify(data) + "\n";
  const tmp = `${file}.tmp.${process.pid}`;
  fs.writeFileSync(tmp, text, { mode: 0o600 });
  fs.renameSync(tmp, file);
}

function extractMcp(data: Record<string, unknown>): Record<string, McpServer> {
  const out: Record<string, McpServer> = {};
  const block = data.mcp_servers;
  if (!block || typeof block !== "object") return out;
  for (const [name, raw] of Object.entries(block as Record<string, unknown>)) {
    if (!raw || typeof raw !== "object") continue;
    const r = raw as Record<string, unknown>;
    const server: McpServer = {};
    if (typeof r.command === "string") server.command = r.command;
    if (Array.isArray(r.args)) server.args = r.args.map(String);
    // Codex often uses [mcp_servers.name.env] nested table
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
    if (server.url) server.type = "http";
    else if (server.command) server.type = "stdio";

    const known = new Set(["command", "args", "env", "url", "headers"]);
    const extra: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(r)) {
      if (!known.has(k)) extra[k] = v;
    }
    if (Object.keys(extra).length) server.hostOptions = { codex: extra };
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
    const entry: Record<string, unknown> = { ...(s.hostOptions?.codex ?? {}) };
    if (s.command) entry.command = s.command;
    if (s.args?.length) entry.args = s.args;
    if (s.env && Object.keys(s.env).length) entry.env = s.env;
    if (s.url) entry.url = s.url;
    if (s.headers && Object.keys(s.headers).length) entry.headers = s.headers;
    mcp_servers[name] = entry;
  }
  return { ...data, mcp_servers };
}

export const codexAdapter: HostAdapter = {
  id: "codex",
  isPresent() {
    const p = hostPaths("codex");
    return fs.existsSync(p.root) || fs.existsSync(p.config);
  },
  snapshot(): HostSnapshot {
    const paths = hostPaths("codex");
    const warnings: string[] = [];
    const present = this.isPresent();
    if (!present) warnings.push("Codex config/root not found");
    return {
      host: "codex",
      present,
      mcpServers: present ? this.readMcp() : {},
      skills: present ? this.readSkills() : [],
      paths,
      warnings,
    };
  },
  readMcp() {
    return extractMcp(loadToml(hostPaths("codex").config));
  },
  writeMcp(servers, opts) {
    const { config } = hostPaths("codex");
    const data = loadToml(config);
    const next = applyMcp(data, servers);
    if (opts.dryRun) return;
    writeToml(config, next);
  },
  readSkills() {
    return listSkills(hostPaths("codex").skills).filter((s) => s.name !== ".system");
  },
  skillsDir() {
    return hostPaths("codex").skills;
  },
  backupTargets() {
    return [hostPaths("codex").config];
  },
};
