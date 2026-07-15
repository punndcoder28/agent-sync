# agent-sync

Sync **skills** and **MCP server config** across:

- Grok CLI (`~/.grok`)
- Claude Code (`~/.claude.json`, `~/.claude/skills`)
- Codex CLI (`~/.codex`)

Does **not** sync chats, session history, models, or UI preferences.

## Install

```bash
cd ~/Desktop/projects/sync
npm install
npm run build
npm link          # puts `agent-sync` on your PATH
```

Or run without linking:

```bash
npm run dev -- status
```

## Profile location

Default: `~/.agent-profile`

Override:

```bash
export AGENT_PROFILE=/path/to/profile
# or
agent-sync status -p /path/to/profile
```

Layout:

```text
~/.agent-profile/
  profile.json           # metadata
  mcp/servers.json       # MCP definitions (file mode 600)
  skills/<name>/SKILL.md # shared skills
  backups/               # pre-push snapshots of host configs
```

## Workflow

```bash
agent-sync init          # create profile
agent-sync pull          # import MCP + skills from all three hosts
agent-sync status        # see drift
agent-sync push --dry-run
agent-sync push          # write MCP + symlink skills to all hosts
agent-sync doctor        # permissions / missing hosts / bad paths
```

### Host filters

```bash
agent-sync pull --hosts grok,codex
agent-sync push --hosts claude
agent-sync pull --prefer grok   # grok wins when MCP definitions conflict
```

## What push does

1. Backs up each host’s config under `~/.agent-profile/backups/<timestamp>/`
2. Writes the profile’s MCP server set into that host’s config format
3. Symlinks each profile skill into the host’s skills directory

After MCP changes, **restart** the CLIs so they reload server lists.

## Secrets (read carefully)

- Host configs may already store API tokens, connection strings, etc. as values used when an MCP server process starts.
- `pull` copies those MCP definitions **as-is** into `~/.agent-profile/mcp/servers.json` so a later `push` can recreate them.
- That profile file is created with mode `600` and is meant to stay **on this machine**.
- **Do not commit** `mcp/servers.json` (or a dumped profile) to git.
- `status --json` and `status -v` **redact** sensitive-looking keys/values in terminal output. Redaction is for display only; files on disk are unchanged.
- This tool does **not** read your shell environment to discover secrets. It only reads/writes the config files the three CLIs already use, plus the local profile.

## Skills strategy

Skills live once under the profile. Hosts get **symlinks** into:

| Host   | Skills directory        |
|--------|-------------------------|
| Grok   | `~/.grok/skills`        |
| Claude | `~/.claude/skills`      |
| Codex  | `~/.codex/skills`       |

Edit a skill under `~/.agent-profile/skills/...` and all three see the same files on disk. Open sessions may still need a restart or re-activation to pick up changes.

## Development

```bash
npm run dev -- status
npm test
npm run build
```
