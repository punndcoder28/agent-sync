#!/usr/bin/env node
import { Command } from "commander";
import { cmdInit } from "./commands/init.js";
import { cmdStatus } from "./commands/status.js";
import { cmdPull } from "./commands/pull.js";
import { cmdPush } from "./commands/push.js";
import { cmdDoctor } from "./commands/doctor.js";

const program = new Command();

program
  .name("agent-sync")
  .description(
    "Sync skills and MCP config across Grok CLI, Claude Code, and Codex CLI.\n" +
      "Does not sync chats or session history.",
  )
  .version("0.1.0");

program
  .command("init")
  .description("Create ~/.agent-profile (or AGENT_PROFILE)")
  .option("-p, --profile <dir>", "Profile directory")
  .option("--hosts <list>", "Comma-separated hosts", "grok,claude,codex")
  .action(async (opts) => {
    await cmdInit({
      profileDir: opts.profile,
      hosts: String(opts.hosts).split(",").map((s: string) => s.trim()),
    });
  });

program
  .command("status")
  .description("Show drift between profile and hosts")
  .option("-p, --profile <dir>", "Profile directory")
  .option("--hosts <list>", "Comma-separated hosts")
  .option("--json", "JSON output (secrets redacted)")
  .option("-v, --verbose", "Show redacted MCP details")
  .action(async (opts) => {
    await cmdStatus({
      profileDir: opts.profile,
      hosts: opts.hosts
        ? String(opts.hosts).split(",").map((s: string) => s.trim())
        : undefined,
      json: !!opts.json,
      verbose: !!opts.verbose,
    });
  });

program
  .command("pull")
  .description("Import MCP + skills from hosts into the profile")
  .option("-p, --profile <dir>", "Profile directory")
  .option("--hosts <list>", "Comma-separated hosts")
  .option("--prefer <host>", "Host that wins MCP conflicts", "grok")
  .option("-n, --dry-run", "Show what would be imported")
  .action(async (opts) => {
    await cmdPull({
      profileDir: opts.profile,
      hosts: opts.hosts
        ? String(opts.hosts).split(",").map((s: string) => s.trim())
        : undefined,
      prefer: opts.prefer,
      dryRun: !!opts.dryRun,
    });
  });

program
  .command("push")
  .description("Project profile MCP + skills out to hosts (backs up first)")
  .option("-p, --profile <dir>", "Profile directory")
  .option("--hosts <list>", "Comma-separated hosts")
  .option("-n, --dry-run", "Show what would be written")
  .action(async (opts) => {
    await cmdPush({
      profileDir: opts.profile,
      hosts: opts.hosts
        ? String(opts.hosts).split(",").map((s: string) => s.trim())
        : undefined,
      dryRun: !!opts.dryRun,
    });
  });

program
  .command("doctor")
  .description("Check profile, permissions, and host presence")
  .option("-p, --profile <dir>", "Profile directory")
  .option("--hosts <list>", "Comma-separated hosts")
  .action(async (opts) => {
    await cmdDoctor({
      profileDir: opts.profile,
      hosts: opts.hosts
        ? String(opts.hosts).split(",").map((s: string) => s.trim())
        : undefined,
    });
  });

program.parseAsync(process.argv).catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
