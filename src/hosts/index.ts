import type { HostId } from "../types.js";
import type { HostAdapter } from "./types.js";
import { grokAdapter } from "./grok.js";
import { claudeAdapter } from "./claude.js";
import { codexAdapter } from "./codex.js";

const adapters: Record<HostId, HostAdapter> = {
  grok: grokAdapter,
  claude: claudeAdapter,
  codex: codexAdapter,
};

export function getAdapter(host: HostId): HostAdapter {
  return adapters[host];
}

export function allAdapters(): HostAdapter[] {
  return Object.values(adapters);
}

export function resolveHosts(filter?: string[]): HostId[] {
  if (!filter?.length) return ["grok", "claude", "codex"];
  const out: HostId[] = [];
  for (const f of filter) {
    const id = f.toLowerCase() as HostId;
    if (!(id in adapters)) {
      throw new Error(`Unknown host: ${f}. Use: grok, claude, codex`);
    }
    out.push(id);
  }
  return out;
}

export type { HostAdapter } from "./types.js";
